import {
  pgTable,
  text,
  timestamp,
  boolean,
  pgEnum,
  primaryKey,
  integer,
} from "drizzle-orm/pg-core";

/* ============================================================
 * Better Auth 标准表（user / session / account / verification）
 * 字段命名遵循 Better Auth v1 默认约定，配合 drizzleAdapter 使用
 * ============================================================ */

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  bio: text("bio"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const session = pgTable("session", {
  id: text("id").primaryKey(),
  expiresAt: timestamp("expires_at").notNull(),
  token: text("token").notNull().unique(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
});

export const account = pgTable("account", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: timestamp("access_token_expires_at"),
  refreshTokenExpiresAt: timestamp("refresh_token_expires_at"),
  scope: text("scope"),
  password: text("password"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at"),
  updatedAt: timestamp("updated_at"),
});

/* ============================================================
 * 业务表
 * ============================================================ */

export const friendRequestStatusEnum = pgEnum("friend_request_status", [
  "pending",
  "accepted",
  "rejected",
  "removed",
]);

export const visibilityLevelEnum = pgEnum("visibility_level", [
  "immediate", // 仅直接关系
  "2-hop", // 2 跳内可见
  "3-hop", // 3 跳内可见
]);

/** 关联确认请求 */
export const friendRequest = pgTable("friend_request", {
  id: text("id").primaryKey(),
  fromUserId: text("from_user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  toUserId: text("to_user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  status: friendRequestStatusEnum("status").notNull().default("pending"),
  /** 关系标签：朋友/同事/家人 等 */
  relationshipLabel: text("relationship_label").notNull().default("朋友"),
  /** 授权对方可见的层级 */
  visibilityLevel: visibilityLevelEnum("visibility_level")
    .notNull()
    .default("immediate"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  decidedAt: timestamp("decided_at"),
});

/** 可见性规则缓存（关联确认后写入，加速查询时截断） */
export const visibilityRule = pgTable(
  "visibility_rule",
  {
    ownerId: text("owner_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    viewerId: text("viewer_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    /** 最大可见跳数：immediate=1, 2-hop=2, 3-hop=3 */
    maxHop: integer("max_hop").notNull(),
    expiresAt: timestamp("expires_at"),
  },
  (t) => [primaryKey({ columns: [t.ownerId, t.viewerId] })]
);

export type User = typeof user.$inferSelect;
export type Session = typeof session.$inferSelect;
export type FriendRequest = typeof friendRequest.$inferSelect;
export type VisibilityRule = typeof visibilityRule.$inferSelect;
