import { notFound } from "next/navigation";
import { OtherGraphView } from "@/components/graph/other-graph-view";
import { getSession } from "@/lib/session";
import { getViewableGraph } from "@/lib/neo4j/edges";
import { getMaxHopForViewer } from "@/lib/services/relationship";
import { db } from "@/lib/db";
import { schema } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

interface PageProps {
  params: Promise<{ userId: string }>;
}

export default async function OtherGraphPage({ params }: PageProps) {
  const session = await getSession();
  if (!session) notFound();
  const { userId: ownerUserId } = await params;

  if (ownerUserId === session.user.id) {
    // 访问自己则跳到 dashboard
    return (
      <div className="p-8 text-center text-muted-foreground">
        查看自己请前往{" "}
        <a href="/dashboard" className="text-primary hover:underline">
          我的图谱
        </a>
      </div>
    );
  }

  const maxHop = await getMaxHopForViewer({
    ownerId: ownerUserId,
    viewerId: session.user.id,
  });

  if (maxHop === 0) {
    return (
      <div className="flex flex-col items-center gap-3 p-12 text-center">
        <h1 className="text-xl font-semibold">无权访问</h1>
        <p className="text-muted-foreground">
          你与该用户尚未建立关联，无法查看其关系图谱。
        </p>
        <a
          href="/requests"
          className="rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground hover:bg-primary/90"
        >
          发起关联请求
        </a>
      </div>
    );
  }

  const [graph, ownerRow] = await Promise.all([
    getViewableGraph({
      ownerUserId,
      viewerUserId: session.user.id,
      maxHop,
    }),
    db
      .select({ name: schema.user.name })
      .from(schema.user)
      .where(eq(schema.user.id, ownerUserId))
      .limit(1),
  ]);

  const ownerName =
    ownerRow[0]?.name ?? graph.nodes[0]?.data.label ?? "未知用户";

  return (
    <OtherGraphView
      initialElements={graph}
      ownerName={ownerName}
      maxHop={maxHop}
    />
  );
}
