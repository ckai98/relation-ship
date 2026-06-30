"use client";

import { useState } from "react";
import { RelationGraph } from "@/components/graph/RelationGraph";
import { NodePanel } from "@/components/graph/NodePanel";
import type { GraphElements, GraphNodeData } from "@/lib/validators/graph";

interface OtherGraphViewProps {
  initialElements: GraphElements;
  ownerName: string;
  maxHop: number;
}

export function OtherGraphView({
  initialElements,
  ownerName,
  maxHop,
}: OtherGraphViewProps) {
  const [selected, setSelected] = useState<GraphNodeData | null>(null);

  function handleSelect(nodeId: string | null) {
    if (!nodeId) {
      setSelected(null);
      return;
    }
    const node = initialElements.nodes.find((n) => n.data.id === nodeId);
    if (node) setSelected(node.data);
  }

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-2xl font-bold">{ownerName} 的关系图谱</h1>
        <p className="text-sm text-muted-foreground">
          受限视图 · 可见 {maxHop} 跳 · {initialElements.nodes.length} 个节点
        </p>
      </div>
      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <div className="h-[600px] rounded-lg border bg-card">
          <RelationGraph
            elements={initialElements}
            layout="concentric"
            onSelectNode={handleSelect}
          />
        </div>
        <div className="h-[600px] rounded-lg border bg-card">
          <NodePanel node={selected} canEdit={false} onClose={() => setSelected(null)} />
        </div>
      </div>
    </div>
  );
}
