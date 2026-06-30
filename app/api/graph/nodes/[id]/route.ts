import { NextResponse } from "next/server";
import { requireUser } from "@/lib/session";
import {
  updateContactNode,
  deleteContactNode,
} from "@/lib/neo4j/nodes";
import { updateContactSchema } from "@/lib/validators/graph";
import { ZodError } from "zod";

/** 编辑外部联系人 */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await requireUser();
  const { id: contactId } = await params;
  const body = await request.json().catch(() => null);
  if (!body) {
    return NextResponse.json({ message: "无效请求体" }, { status: 400 });
  }

  try {
    const input = updateContactSchema.parse(body);
    await updateContactNode({
      contactId,
      ownerId: user.id,
      name: input.name,
      note: input.note,
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof ZodError) {
      return NextResponse.json(
        { message: err.issues[0]?.message ?? "参数错误" },
        { status: 400 }
      );
    }
    return NextResponse.json({ message: "服务器错误" }, { status: 500 });
  }
}

/** 删除外部联系人（含其上的关系） */
export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await requireUser();
  const { id: contactId } = await params;
  await deleteContactNode({ contactId, ownerId: user.id });
  return NextResponse.json({ ok: true });
}
