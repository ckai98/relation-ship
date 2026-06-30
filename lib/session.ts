import { headers } from "next/headers";
import { auth } from "@/lib/auth";

/**
 * 在服务端获取当前会话，未登录返回 null。
 * 用于 API 路由与 Server Components。
 */
export async function getSession() {
  const session = await auth.api.getSession({
    headers: await headers(),
  });
  return session;
}

/** 获取当前登录用户，未登录抛错（用于受保护接口） */
export async function requireUser() {
  const session = await getSession();
  if (!session) {
    throw new Response("未登录", { status: 401 });
  }
  return session.user;
}
