import { NextResponse } from "next/server";
import { requireUser } from "@/lib/session";
import { shortestPath } from "@/lib/neo4j/paths";
import { z } from "zod";

const bodySchema = z.object({
  targetUserId: z.string().min(1),
  maxHop: z.number().int().min(1).max(6).optional(),
});

/** 六度分隔：查询当前用户到目标用户的最短关联路径 */
export async function POST(request: Request) {
  const user = await requireUser();
  const body = await request.json().catch(() => null);
  if (!body) {
    return NextResponse.json({ message: "无效请求体" }, { status: 400 });
  }

  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { message: parsed.error.issues[0]?.message ?? "参数错误" },
      { status: 400 }
    );
  }

  if (parsed.data.targetUserId === user.id) {
    return NextResponse.json({ message: "不能查询自己" }, { status: 400 });
  }

  const path = await shortestPath({
    fromUserId: user.id,
    toUserId: parsed.data.targetUserId,
    maxHop: parsed.data.maxHop ?? 6,
  });

  if (!path) {
    return NextResponse.json({
      found: false,
      message: "在 6 跳内未找到关联路径",
    });
  }

  return NextResponse.json({
    found: true,
    hops: path.edges.length,
    elements: path,
  });
}
