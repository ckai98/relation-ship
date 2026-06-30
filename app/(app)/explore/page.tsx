import { redirect } from "next/navigation";
import { ExploreView } from "@/components/explore/explore-view";
import { getSession } from "@/lib/session";

export default async function ExplorePage() {
  const session = await getSession();
  if (!session) redirect("/login");
  return <ExploreView />;
}
