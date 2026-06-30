import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { db } from "./db";
import * as schema from "./db/schema";

/**
 * Better Auth 配置
 * - 使用 Drizzle + PostgreSQL adapter
 * - 启用邮箱密码登录
 * - 注册成功后通过 after hook 同步创建 Neo4j :User 节点
 */
export const auth = betterAuth({
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: {
      user: schema.user,
      session: schema.session,
      account: schema.account,
      verification: schema.verification,
    },
  }),
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: false, // MVP 阶段不强制邮箱验证
  },
  session: {
    expiresIn: 60 * 60 * 24 * 7, // 7 天
    updateAge: 60 * 60 * 24, // 1 天刷新一次
  },
  user: {
    additionalFields: {
      bio: {
        type: "string",
        required: false,
      },
    },
  },
  // 注册完成后同步创建 Neo4j 节点（动态导入避免循环依赖）
  databaseHooks: {
    user: {
      create: {
        after: async (user) => {
          try {
            const { createUserNode } = await import("./neo4j/nodes");
            await createUserNode({
              userId: user.id,
              name: user.name,
              avatarUrl: user.image ?? null,
              bio: user.bio ?? null,
            });
          } catch (err) {
            // Neo4j 同步失败不应阻断注册流程，仅记录日志
            console.error("[auth] 同步 Neo4j 用户节点失败:", err);
          }
        },
      },
    },
  },
});

export type Session = typeof auth.$Infer.Session;
