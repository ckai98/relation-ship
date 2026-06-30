import { NextResponse } from "next/server";
import { requireUser } from "@/lib/session";
import { searchUsersInPg } from "@/lib/db/queries";

/** 搜索平台用户（按昵称或邮箱），用于发起关联请求 */
export async function GET(request: Request) {
  const user = await requireUser();
  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q")?.trim() ?? "";
  if (q.length === 0) {
    return NextResponse.json({ users: [] });
  }
  const users = await searchUsersInPg({
    query: q,
    excludeUserId: user.id,
    limit: 10,
  });
  return NextResponse.json({ users });
}
