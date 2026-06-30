import { writeQuery, readQuery } from "./index";
import { getUserNode } from "./nodes";
import type {
  GraphElements,
  GraphNodeData,
  GraphEdgeData,
} from "@/lib/validators/graph";

/* ============================================================
 * 关系边操作
 * ============================================================ */

/**
 * 创建用户之间的双向 KNOWS 边（关联确认通过后调用）
 * visibilityLevel: immediate | 2-hop | 3-hop
 */
export async function createKnowsEdge(input: {
  fromUserId: string;
  toUserId: string;
  relationshipLabel: string;
  visibilityLevel: string;
}): Promise<void> {
  await writeQuery(
    `
    MATCH (a:User { userId: $fromUserId }), (b:User { userId: $toUserId })
    MERGE (a)-[r1:KNOWS]->(b)
    MERGE (b)-[r2:KNOWS]->(a)
    SET r1.confirmedAt = $ts,
        r1.relationshipLabel = $label,
        r1.visibilityLevel = $level,
        r2.confirmedAt = $ts,
        r2.relationshipLabel = $label,
        r2.visibilityLevel = $level
    `,
    {
      fromUserId: input.fromUserId,
      toUserId: input.toUserId,
      label: input.relationshipLabel,
      level: input.visibilityLevel,
      ts: new Date().toISOString(),
    }
  );
}

/** 删除用户之间的双向 KNOWS 边（解除关联） */
export async function deleteKnowsEdge(input: {
  fromUserId: string;
  toUserId: string;
}): Promise<void> {
  await writeQuery(
    `
    MATCH (a:User { userId: $fromUserId })-[r:KNOWS]-(b:User { userId: $toUserId })
    DELETE r
    `,
    input
  );
}

/** 用户与自己的外部联系人之间手动添加 KNOWS 边 */
export async function createManualEdge(input: {
  ownerId: string;
  contactId: string;
  relationshipLabel: string;
}): Promise<void> {
  await writeQuery(
    `
    MATCH (u:User { userId: $ownerId }), (c:Contact { contactId: $contactId, ownerId: $ownerId })
    MERGE (u)-[r:KNOWS]->(c)
    SET r.manual = true,
        r.relationshipLabel = $label
    `,
    {
      ownerId: input.ownerId,
      contactId: input.contactId,
      label: input.relationshipLabel,
    }
  );
}

/** 删除用户与联系人之间的手动关系 */
export async function deleteManualEdge(input: {
  ownerId: string;
  contactId: string;
}): Promise<void> {
  await writeQuery(
    `
    MATCH (u:User { userId: $ownerId })-[r:KNOWS]->(c:Contact { contactId: $contactId })
    DELETE r
    `,
    input
  );
}

/* ============================================================
 * 图谱查询
 * ============================================================ */

/** 获取当前用户的完整个人图（自己 + 外部联系人 + 直接关联的平台用户） */
export async function getUserGraph(userId: string): Promise<GraphElements> {
  const records = await readQuery<{
    selfId: string;
    selfName: string;
    selfAvatar: string | null;
    selfBio: string | null;
    contacts: {
      id: string;
      name: string;
      note: string | null;
      ownerId: string;
    }[];
    users: {
      id: string;
      name: string;
      avatarUrl: string | null;
      bio: string | null;
    }[];
    edges: {
      source: string;
      target: string;
      label: string;
      visibility: string;
      confirmedAt: string | null;
    }[];
  }>(
    `
    MATCH (u:User { userId: $userId })
    OPTIONAL MATCH (u)-[:OWNS]->(c:Contact)
    OPTIONAL MATCH (u)-[r:KNOWS]->(other:User)
    WITH u, collect(DISTINCT c) AS cs, collect(DISTINCT other) AS others, collect(DISTINCT r) AS rs
    RETURN
      u.userId AS selfId,
      u.name AS selfName,
      u.avatarUrl AS selfAvatar,
      u.bio AS selfBio,
      [c IN cs WHERE c IS NOT NULL | {
        id: c.contactId, name: c.name, note: c.note, ownerId: c.ownerId
      }] AS contacts,
      [o IN others WHERE o IS NOT NULL | {
        id: o.userId, name: o.name, avatarUrl: o.avatarUrl, bio: o.bio
      }] AS users,
      [r IN rs WHERE r IS NOT NULL | {
        source: u.userId,
        target: coalesce(endNode(r).userId, startNode(r).userId),
        label: r.relationshipLabel,
        visibility: r.visibilityLevel,
        confirmedAt: r.confirmedAt
      }] AS edges
    `,
    { userId }
  );

  if (records.length === 0) {
    return { nodes: [], edges: [] };
  }

  const r = records[0];
  const nodes: { data: GraphNodeData }[] = [];

  // 自身节点
  nodes.push({
    data: {
      id: r.selfId,
      label: r.selfName,
      kind: "user",
      avatarUrl: r.selfAvatar,
      bio: r.selfBio,
    },
  });

  // 外部联系人节点
  for (const c of r.contacts ?? []) {
    nodes.push({
      data: {
        id: c.id,
        label: c.name,
        kind: "contact",
        ownerId: c.ownerId,
        note: c.note,
      },
    });
  }

  // 关联的平台用户节点
  for (const u of r.users ?? []) {
    nodes.push({
      data: {
        id: u.id,
        label: u.name,
        kind: "user",
        avatarUrl: u.avatarUrl,
        bio: u.bio,
      },
    });
  }

  const edges: { data: GraphEdgeData }[] = (r.edges ?? []).map((e) => ({
    data: {
      id: `${e.source}->${e.target}`,
      source: e.source,
      target: e.target,
      label: e.label ?? "认识",
      visibilityLevel: e.visibility ?? undefined,
      confirmedAt: e.confirmedAt,
    },
  }));

  return { nodes, edges };
}

/**
 * 查看他人图谱：以 ownerUserId 为中心，按 maxHop 跳数截断。
 * 仅返回 :KNOWS 关系跨越的 :User 节点（不暴露 Contact 私有节点）。
 */
export async function getViewableGraph(input: {
  ownerUserId: string;
  /** 保留用于未来在 Cypher 层做 viewer 维度过滤；当前权限截断由调用方算好 maxHop 传入 */
  viewerUserId: string;
  maxHop: number;
}): Promise<GraphElements> {
  const hop = Math.max(1, Math.min(Math.floor(input.maxHop), 3));

  // 单独查 root 节点（保证无关系时也能显示自己）
  const root = await getUserNode(input.ownerUserId);

  // 查可达邻居节点（1..hop 跳）
  const neighborRecords = await readQuery<{
    id: string;
    name: string;
    avatarUrl: string | null;
    bio: string | null;
  }>(
    `
    MATCH (root:User { userId: $ownerUserId })-[:KNOWS*1..${hop}]-(n:User)
    RETURN DISTINCT n.userId AS id, n.name AS name, n.avatarUrl AS avatarUrl, n.bio AS bio
    `,
    { ownerUserId: input.ownerUserId }
  );

  // 查可达子图内的所有 KNOWS 边（去重）
  const edgeRecords = await readQuery<{
    source: string;
    target: string;
    label: string;
    visibility: string;
  }>(
    `
    MATCH (root:User { userId: $ownerUserId })
    MATCH p = (root)-[:KNOWS*1..${hop}]-(n:User)
    UNWIND relationships(p) AS r
    WITH DISTINCT r
    RETURN
      startNode(r).userId AS source,
      endNode(r).userId AS target,
      r.relationshipLabel AS label,
      r.visibilityLevel AS visibility
    `,
    { ownerUserId: input.ownerUserId }
  );

  const nodes: { data: GraphNodeData }[] = [];
  if (root) {
    nodes.push({ data: root });
  }
  const seen = new Set(root ? [root.id] : []);
  for (const n of neighborRecords) {
    if (seen.has(n.id)) continue;
    seen.add(n.id);
    nodes.push({
      data: {
        id: n.id,
        label: n.name,
        kind: "user",
        avatarUrl: n.avatarUrl,
        bio: n.bio,
      },
    });
  }

  const edgeSet = new Set<string>();
  const edges: { data: GraphEdgeData }[] = [];
  for (const e of edgeRecords) {
    const key = `${e.source}->${e.target}`;
    if (edgeSet.has(key)) continue;
    edgeSet.add(key);
    edges.push({
      data: {
        id: key,
        source: e.source,
        target: e.target,
        label: e.label ?? "认识",
        visibilityLevel: e.visibility ?? undefined,
      },
    });
  }

  return { nodes, edges };
}
