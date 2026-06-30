import { db } from "@/lib/db";
import { schema } from "@/lib/db/schema";
import { and, eq, or } from "drizzle-orm";
import { createKnowsEdge, deleteKnowsEdge } from "@/lib/neo4j/edges";
import { VISIBILITY_HOPS } from "@/lib/validators/requests";

/**
 * 关联请求服务：负责 PG 与 Neo4j 双库一致性的单一入口。
 * 所有变更必须经此模块，避免权限漂移。
 */

/** 接受关联请求：更新状态 + 创建双向 KNOWS 边 + 写可见性规则 */
export async function acceptFriendRequest(input: {
  requestId: string;
  decidedByUserId: string;
}): Promise<void> {
  const [req] = await db
    .select()
    .from(schema.friendRequest)
    .where(eq(schema.friendRequest.id, input.requestId))
    .limit(1);

  if (!req) throw new Error("关联请求不存在");
  if (req.toUserId !== input.decidedByUserId) {
    throw new Error("无权处理此请求");
  }
  if (req.status !== "pending") {
    throw new Error(`请求已处理（${req.status}）`);
  }

  // 1. 更新 PG 请求状态
  await db
    .update(schema.friendRequest)
    .set({ status: "accepted", decidedAt: new Date() })
    .where(eq(schema.friendRequest.id, req.id));

  // 2. Neo4j 创建双向 KNOWS 边
  await createKnowsEdge({
    fromUserId: req.fromUserId,
    toUserId: req.toUserId,
    relationshipLabel: req.relationshipLabel,
    visibilityLevel: req.visibilityLevel,
  });

  // 3. 写入双向可见性规则（缓存，加速受限图谱查询）
  const maxHop = VISIBILITY_HOPS[req.visibilityLevel] ?? 1;
  await db
    .insert(schema.visibilityRule)
    .values([
      { ownerId: req.fromUserId, viewerId: req.toUserId, maxHop },
      { ownerId: req.toUserId, viewerId: req.fromUserId, maxHop },
    ])
    .onConflictDoUpdate({
      target: [schema.visibilityRule.ownerId, schema.visibilityRule.viewerId],
      set: { maxHop },
    });
}

/** 拒绝关联请求 */
export async function rejectFriendRequest(input: {
  requestId: string;
  decidedByUserId: string;
}): Promise<void> {
  const [req] = await db
    .select()
    .from(schema.friendRequest)
    .where(eq(schema.friendRequest.id, input.requestId))
    .limit(1);

  if (!req) throw new Error("关联请求不存在");
  if (req.toUserId !== input.decidedByUserId) {
    throw new Error("无权处理此请求");
  }
  if (req.status !== "pending") {
    throw new Error(`请求已处理（${req.status}）`);
  }

  await db
    .update(schema.friendRequest)
    .set({ status: "rejected", decidedAt: new Date() })
    .where(eq(schema.friendRequest.id, req.id));
}

/** 解除已确认的关联：删除双向边 + 可见性规则 + 标记请求 */
export async function removeRelationship(input: {
  ownerId: string;
  otherUserId: string;
}): Promise<void> {
  // 删除 Neo4j 双向边
  await deleteKnowsEdge({
    fromUserId: input.ownerId,
    toUserId: input.otherUserId,
  });

  // 删除双向可见性规则
  await db
    .delete(schema.visibilityRule)
    .where(
      or(
        and(
          eq(schema.visibilityRule.ownerId, input.ownerId),
          eq(schema.visibilityRule.viewerId, input.otherUserId)
        ),
        and(
          eq(schema.visibilityRule.ownerId, input.otherUserId),
          eq(schema.visibilityRule.viewerId, input.ownerId)
        )
      )
    );

  // 删除关系后更新原请求状态为已解除，保持 PG 与 Neo4j 数据一致性
  await db
    .update(schema.friendRequest)
    .set({ status: "removed" })
    .where(
      or(
        and(
          eq(schema.friendRequest.fromUserId, input.ownerId),
          eq(schema.friendRequest.toUserId, input.otherUserId)
        ),
        and(
          eq(schema.friendRequest.fromUserId, input.otherUserId),
          eq(schema.friendRequest.toUserId, input.ownerId)
        )
      )
    );
}

/** 获取当前用户与某个对方用户之间的可见性最大跳数 */
export async function getMaxHopForViewer(input: {
  ownerId: string;
  viewerId: string;
}): Promise<number> {
  const [rule] = await db
    .select()
    .from(schema.visibilityRule)
    .where(
      and(
        eq(schema.visibilityRule.ownerId, input.ownerId),
        eq(schema.visibilityRule.viewerId, input.viewerId)
      )
    )
    .limit(1);
  return rule?.maxHop ?? 0; // 0 表示无权访问
}
