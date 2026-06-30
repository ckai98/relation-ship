import { NextResponse } from "next/server";
import { requireUser } from "@/lib/session";
import { getViewableGraph } from "@/lib/neo4j/edges";
import { getMaxHopForViewer } from "@/lib/services/relationship";

/** 查看他人的受限图谱（按可见性层级截断跳数） */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ userId: string }> }
) {
  const user = await requireUser();
  const { userId: ownerUserId } = await params;

  if (ownerUserId === user.id) {
    return NextResponse.json({ message: "查看自己请用 /api/graph" }, { status: 400 });
  }

  const maxHop = await getMaxHopForViewer({
    ownerId: ownerUserId,
    viewerId: user.id,
  });

  if (maxHop === 0) {
    return NextResponse.json(
      { message: "无权访问该用户的图谱，请先建立关联" },
      { status: 403 }
    );
  }

  const graph = await getViewableGraph({
    ownerUserId,
    viewerUserId: user.id,
    maxHop,
  });

  return NextResponse.json({ ...graph, maxHop });
}
