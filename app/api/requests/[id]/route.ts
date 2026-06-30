import { NextResponse } from "next/server";
import { requireUser } from "@/lib/session";
import { updateRequestSchema } from "@/lib/validators/requests";
import {
  acceptFriendRequest,
  rejectFriendRequest,
} from "@/lib/services/relationship";
import { ZodError } from "zod";

/** 接受或拒绝关联请求 */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await requireUser();
  const { id } = await params;
  const body = await request.json().catch(() => null);
  if (!body) {
    return NextResponse.json({ message: "无效请求体" }, { status: 400 });
  }

  try {
    const input = updateRequestSchema.parse(body);

    if (input.status === "accepted") {
      await acceptFriendRequest({ requestId: id, decidedByUserId: user.id });
    } else {
      await rejectFriendRequest({ requestId: id, decidedByUserId: user.id });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof ZodError) {
      return NextResponse.json(
        { message: err.issues[0]?.message ?? "参数错误" },
        { status: 400 }
      );
    }
    const msg = err instanceof Error ? err.message : "服务器错误";
    return NextResponse.json({ message: msg }, { status: 400 });
  }
}
