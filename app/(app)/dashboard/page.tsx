import { redirect } from "next/navigation";
import { DashboardView } from "@/components/dashboard/dashboard-view";
import { getSession } from "@/lib/session";
import { getUserGraph } from "@/lib/neo4j/edges";

export default async function DashboardPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  const elements = await getUserGraph(session.user.id);

  return <DashboardView initialElements={elements} />;
}
