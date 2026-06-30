import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { requireUser } from "@/lib/session";
import { db } from "@/lib/db";
import { schema } from "@/lib/db/schema";
import { and, eq, or, inArray } from "drizzle-orm";
import { createRequestSchema } from "@/lib/validators/requests";
import { ZodError as ZodErr } from "zod";

/** 列出我发出和收到的请求 */
export async function GET() {
  const user = await requireUser();
  const rows = await db
    .select({
      id: schema.friendRequest.id,
      fromUserId: schema.friendRequest.fromUserId,
      toUserId: schema.friendRequest.toUserId,
      status: schema.friendRequest.status,
      relationshipLabel: schema.friendRequest.relationshipLabel,
      visibilityLevel: schema.friendRequest.visibilityLevel,
      createdAt: schema.friendRequest.createdAt,
      decidedAt: schema.friendRequest.decidedAt,
    })
    .from(schema.friendRequest)
    .where(
      or(
        eq(schema.friendRequest.fromUserId, user.id),
        eq(schema.friendRequest.toUserId, user.id)
      )
    );

  // 附带双方昵称（用 inArray 下推，避免全表扫描）
  const userIds = Array.from(
    new Set(rows.flatMap((r) => [r.fromUserId, r.toUserId]))
  );
  const users =
    userIds.length === 0
      ? []
      : await db
          .select({ id: schema.user.id, name: schema.user.name, image: schema.user.image })
          .from(schema.user)
          .where(inArray(schema.user.id, userIds));
  const userMap = new Map(users.map((u) => [u.id, u]));

  return NextResponse.json({
    requests: rows.map((r) => ({
      ...r,
      fromUser: userMap.get(r.fromUserId),
      toUser: userMap.get(r.toUserId),
    })),
  });
}

/** 发起关联请求 */
export async function POST(request: Request) {
  const user = await requireUser();
  const body = await request.json().catch(() => null);
  if (!body) {
    return NextResponse.json({ message: "无效请求体" }, { status: 400 });
  }

  try {
    const input = createRequestSchema.parse(body);

    if (input.toUserId === user.id) {
      return NextResponse.json({ message: "不能向自己发起请求" }, { status: 400 });
    }

    // 校验是否已存在 pending 或 accepted 的请求
    const [existing] = await db
      .select()
      .from(schema.friendRequest)
      .where(
        or(
          and(
            eq(schema.friendRequest.fromUserId, user.id),
            eq(schema.friendRequest.toUserId, input.toUserId)
          ),
          and(
            eq(schema.friendRequest.fromUserId, input.toUserId),
            eq(schema.friendRequest.toUserId, user.id)
          )
        )
      )
      .limit(1);

    if (existing && existing.status !== "rejected") {
      return NextResponse.json(
        { message: `已存在 ${existing.status} 的请求` },
        { status: 409 }
      );
    }

    const id = randomUUID();
    await db.insert(schema.friendRequest).values({
      id,
      fromUserId: user.id,
      toUserId: input.toUserId,
      status: "pending",
      relationshipLabel: input.relationshipLabel,
      visibilityLevel: input.visibilityLevel,
    });

    return NextResponse.json({ id }, { status: 201 });
  } catch (err) {
    if (err instanceof ZodErr) {
      return NextResponse.json(
        { message: err.issues[0]?.message ?? "参数错误" },
        { status: 400 }
      );
    }
    console.error("[api/requests] 创建请求失败:", err);
    return NextResponse.json({ message: "服务器错误" }, { status: 500 });
  }
}
