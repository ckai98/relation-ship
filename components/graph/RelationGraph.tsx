"use client";

import dynamic from "next/dynamic";
import type { GraphElements } from "@/lib/validators/graph";

const RelationGraphInner = dynamic(() => import("./RelationGraphInner"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center text-sm text-muted-foreground">
      正在加载关系图...
    </div>
  ),
});

interface RelationGraphProps {
  elements: GraphElements;
  layout?: "cose" | "concentric" | "breadthfirst" | "circle";
  highlightPath?: GraphElements | null;
  onSelectNode?: (nodeId: string | null) => void;
}

/** Cytoscape 关系图组件（客户端动态加载，避免 SSR） */
export function RelationGraph(props: RelationGraphProps) {
  return <RelationGraphInner {...props} />;
}
