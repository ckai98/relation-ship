import { readQuery } from "./index";
import type {
  GraphElements,
  GraphNodeData,
  GraphEdgeData,
} from "@/lib/validators/graph";

/**
 * 六度分隔核心查询：返回两个用户之间的最短关联路径。
 * 限制最大 6 跳（六度分隔理论上界）。
 *
 * @returns GraphElements 或 null（无路径时）
 */
export async function shortestPath(input: {
  fromUserId: string;
  toUserId: string;
  maxHop?: number;
}): Promise<GraphElements | null> {
  const maxHop = Math.max(1, Math.min(Math.floor(input.maxHop ?? 6), 6));
  const records = await readQuery<{
    nodes: {
      id: string;
      name: string;
      avatarUrl: string | null;
      bio: string | null;
    }[];
    edges: {
      source: string;
      target: string;
      label: string;
      visibility: string;
    }[];
  }>(
    `
    MATCH p = shortestPath((a:User { userId: $fromUserId })-[:KNOWS*..${maxHop}]-(b:User { userId: $toUserId }))
    RETURN
      [n IN nodes(p) | {
        id: n.userId, name: n.name, avatarUrl: n.avatarUrl, bio: n.bio
      }] AS nodes,
      [r IN relationships(p) | {
        source: startNode(r).userId,
        target: endNode(r).userId,
        label: r.relationshipLabel,
        visibility: r.visibilityLevel
      }] AS edges
    `,
    {
      fromUserId: input.fromUserId,
      toUserId: input.toUserId,
    }
  );

  if (records.length === 0) return null;

  const r = records[0];
  const nodes: { data: GraphNodeData }[] = (r.nodes ?? []).map((n) => ({
    data: {
      id: n.id,
      label: n.name,
      kind: "user",
      avatarUrl: n.avatarUrl,
      bio: n.bio,
    },
  }));

  const edges: { data: GraphEdgeData }[] = (r.edges ?? []).map((e) => ({
    data: {
      id: `${e.source}->${e.target}`,
      source: e.source,
      target: e.target,
      label: e.label ?? "认识",
      visibilityLevel: e.visibility ?? undefined,
    },
  }));

  return { nodes, edges };
}

/** 返回路径的跳数信息，用于前端展示「X 度分隔」 */
export function getPathHopCount(elements: GraphElements): number {
  return elements.edges.length;
}
