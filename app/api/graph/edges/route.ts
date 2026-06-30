import { NextResponse } from "next/server";
import { requireUser } from "@/lib/session";
import { createManualEdge } from "@/lib/neo4j/edges";
import { createContactEdgeSchema } from "@/lib/validators/graph";
import { ZodError } from "zod";

/** 用户与自己的外部联系人之间添加手动关系 */
export async function POST(request: Request) {
  const user = await requireUser();
  const body = await request.json().catch(() => null);
  if (!body) {
    return NextResponse.json({ message: "无效请求体" }, { status: 400 });
  }

  try {
    const input = createContactEdgeSchema.parse(body);
    await createManualEdge({
      ownerId: user.id,
      contactId: input.targetContactId,
      relationshipLabel: input.relationshipLabel,
    });
    return NextResponse.json({ ok: true }, { status: 201 });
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
