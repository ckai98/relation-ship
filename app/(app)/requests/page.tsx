import { redirect } from "next/navigation";
import { or, eq, inArray } from "drizzle-orm";
import { RequestsView, type RequestItem } from "@/components/requests/requests-view";
import { getSession } from "@/lib/session";
import { db } from "@/lib/db";
import { schema } from "@/lib/db/schema";

export default async function RequestsPage() {
  const session = await getSession();
  if (!session) redirect("/login");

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
        eq(schema.friendRequest.fromUserId, session.user.id),
        eq(schema.friendRequest.toUserId, session.user.id)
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

  const requests: RequestItem[] = rows.map((r) => ({
    ...r,
    fromUser: userMap.get(r.fromUserId) ?? null,
    toUser: userMap.get(r.toUserId) ?? null,
  }));

  return <RequestsView initialRequests={requests} currentUserId={session.user.id} />;
}
