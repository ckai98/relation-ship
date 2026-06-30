import { db } from "./index";
import { schema } from "./schema";
import { or, ilike, ne, and, inArray } from "drizzle-orm";
import type { GraphNodeData } from "@/lib/validators/graph";

/**
 * 在 PG 侧搜索用户（按 name 或 email）。
 * 同时返回 GraphNodeData 格式，便于前端复用。
 */
export async function searchUsersInPg(input: {
  query: string;
  excludeUserId: string;
  limit?: number;
}): Promise<GraphNodeData[]> {
  const rows = await db
    .select({
      id: schema.user.id,
      name: schema.user.name,
      image: schema.user.image,
      bio: schema.user.bio,
    })
    .from(schema.user)
    .where(
      and(
        ne(schema.user.id, input.excludeUserId),
        or(
          ilike(schema.user.name, `%${input.query}%`),
          ilike(schema.user.email, `%${input.query}%`)
        )
      )
    )
    .limit(input.limit ?? 10);

  return rows.map((r) => ({
    id: r.id,
    label: r.name,
    kind: "user" as const,
    avatarUrl: r.image,
    bio: r.bio,
  }));
}

/** 通过 userId 列表批量获取用户基础信息 */
export async function getUsersByIds(userIds: string[]) {
  if (userIds.length === 0) return [];
  const rows = await db
    .select({
      id: schema.user.id,
      name: schema.user.name,
      image: schema.user.image,
      bio: schema.user.bio,
    })
    .from(schema.user)
    .where(inArray(schema.user.id, userIds));
  return rows;
}
