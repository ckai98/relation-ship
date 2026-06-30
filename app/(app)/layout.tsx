import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { AppNav } from "@/components/layout/app-nav";
import { QueryProvider } from "@/components/query-provider";
import { getSession } from "@/lib/session";
import { db } from "@/lib/db";
import { schema } from "@/lib/db/schema";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }

  // 统计待处理请求数
  const pending = await db
    .select({ id: schema.friendRequest.id })
    .from(schema.friendRequest)
    .where(
      and(
        eq(schema.friendRequest.toUserId, session.user.id),
        eq(schema.friendRequest.status, "pending")
      )
    );

  return (
    <div className="min-h-screen bg-background">
      <AppNav
        user={{
          id: session.user.id,
          name: session.user.name,
          image: session.user.image,
        }}
        pendingCount={pending.length}
      />
      <QueryProvider>
        <main className="mx-auto max-w-7xl p-4 md:p-6">{children}</main>
      </QueryProvider>
    </div>
  );
}
