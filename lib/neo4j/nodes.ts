import { randomUUID } from "node:crypto";
import { writeQuery, readQuery } from "./index";
import type { GraphNodeData } from "@/lib/validators/graph";

/* ============================================================
 * 节点操作
 * ============================================================ */

/** 注册后同步创建 :User 节点 */
export async function createUserNode(input: {
  userId: string;
  name: string;
  avatarUrl?: string | null;
  bio?: string | null;
}): Promise<void> {
  await writeQuery(
    `
    MERGE (u:User { userId: $userId })
    SET u.name = $name,
        u.avatarUrl = $avatarUrl,
        u.bio = $bio
    `,
    {
      userId: input.userId,
      name: input.name,
      avatarUrl: input.avatarUrl ?? null,
      bio: input.bio ?? null,
    }
  );
}

/** 更新用户节点信息（昵称、头像、简介变更时同步） */
export async function updateUserNode(input: {
  userId: string;
  name?: string;
  avatarUrl?: string | null;
  bio?: string | null;
}): Promise<void> {
  await writeQuery(
    `
    MATCH (u:User { userId: $userId })
    SET u.name = coalesce($name, u.name),
        u.avatarUrl = coalesce($avatarUrl, u.avatarUrl),
        u.bio = coalesce($bio, u.bio)
    `,
    input
  );
}

/** 创建外部联系人节点，并建立 OWNS 关系 */
export async function createContactNode(input: {
  ownerId: string;
  name: string;
  note?: string;
}): Promise<string> {
  const contactId = randomUUID();
  await writeQuery(
    `
    MATCH (u:User { userId: $ownerId })
    CREATE (c:Contact {
      contactId: $contactId,
      ownerId: $ownerId,
      name: $name,
      note: $note
    })
    MERGE (u)-[:OWNS]->(c)
    `,
    {
      contactId,
      ownerId: input.ownerId,
      name: input.name,
      note: input.note ?? null,
    }
  );
  return contactId;
}

/** 更新外部联系人 */
export async function updateContactNode(input: {
  contactId: string;
  ownerId: string;
  name?: string;
  note?: string;
}): Promise<void> {
  await writeQuery(
    `
    MATCH (c:Contact { contactId: $contactId, ownerId: $ownerId })
    SET c.name = coalesce($name, c.name),
        c.note = coalesce($note, c.note)
    `,
    input
  );
}

/** 删除外部联系人（同时清理其上的关系） */
export async function deleteContactNode(input: {
  contactId: string;
  ownerId: string;
}): Promise<void> {
  await writeQuery(
    `
    MATCH (c:Contact { contactId: $contactId, ownerId: $ownerId })
    DETACH DELETE c
    `,
    input
  );
}

/**
 * 按昵称搜索平台用户（Neo4j 侧仅按 name 搜）。
 * email 搜索请在 PG 侧用 db.query.user 实现（见 lib/db/queries.ts）。
 */
export async function searchPlatformUsersByName(input: {
  query: string;
  excludeUserId: string;
  limit?: number;
}): Promise<GraphNodeData[]> {
  const records = await readQuery<{
    id: string;
    name: string;
    avatarUrl: string | null;
    bio: string | null;
  }>(
    `
    MATCH (u:User)
    WHERE u.userId <> $excludeUserId
      AND toLower(u.name) CONTAINS toLower($query)
    RETURN u.userId AS id, u.name AS name, u.avatarUrl AS avatarUrl, u.bio AS bio
    LIMIT $limit
    `,
    {
      excludeUserId: input.excludeUserId,
      query: input.query,
      limit: input.limit ?? 10,
    }
  );
  return records.map((r) => ({
    id: r.id,
    label: r.name,
    kind: "user" as const,
    avatarUrl: r.avatarUrl,
    bio: r.bio,
  }));
}

/** 根据 userId 获取单个用户节点数据 */
export async function getUserNode(userId: string): Promise<GraphNodeData | null> {
  const records = await readQuery<{
    id: string;
    name: string;
    avatarUrl: string | null;
    bio: string | null;
  }>(
    `
    MATCH (u:User { userId: $userId })
    RETURN u.userId AS id, u.name AS name, u.avatarUrl AS avatarUrl, u.bio AS bio
    `,
    { userId }
  );
  if (records.length === 0) return null;
  const r = records[0];
  return {
    id: r.id,
    label: r.name,
    kind: "user",
    avatarUrl: r.avatarUrl,
    bio: r.bio,
  };
}
