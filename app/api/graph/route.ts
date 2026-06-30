import { NextResponse } from "next/server";
import { requireUser } from "@/lib/session";
import { getUserGraph } from "@/lib/neo4j/edges";
import { createContactNode } from "@/lib/neo4j/nodes";
import { createContactSchema } from "@/lib/validators/graph";
import { ZodError } from "zod";

/** 获取当前用户的完整个人图 */
export async function GET() {
  const user = await requireUser();
  const graph = await getUserGraph(user.id);
  return NextResponse.json(graph);
}

/** 添加外部联系人节点 */
export async function POST(request: Request) {
  const user = await requireUser();
  const body = await request.json().catch(() => null);
  if (!body) {
    return NextResponse.json({ message: "无效请求体" }, { status: 400 });
  }

  try {
    const input = createContactSchema.parse(body);
    const contactId = await createContactNode({
      ownerId: user.id,
      name: input.name,
      note: input.note,
    });
    return NextResponse.json({ contactId }, { status: 201 });
  } catch (err) {
    if (err instanceof ZodError) {
      return NextResponse.json(
        { message: err.issues[0]?.message ?? "参数错误" },
        { status: 400 }
      );
    }
    console.error("[api/graph] 添加联系人失败:", err);
    return NextResponse.json({ message: "服务器错误" }, { status: 500 });
  }
}
