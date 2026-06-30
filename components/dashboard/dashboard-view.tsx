"use client";

import { useCallback, useState } from "react";
import { toast } from "sonner";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { RelationGraph } from "@/components/graph/RelationGraph";
import { NodePanel } from "@/components/graph/NodePanel";
import { AddContactDialog } from "@/components/graph/AddContactDialog";
import { NewRequestDialog } from "@/components/graph/NewRequestDialog";
import { useGraphStore } from "@/stores/graph-store";
import type { GraphElements } from "@/lib/validators/graph";

interface DashboardViewProps {
  initialElements: GraphElements;
}

export function DashboardView({ initialElements }: DashboardViewProps) {
  const [elements, setElements] = useState<GraphElements>(initialElements);
  const [refreshing, setRefreshing] = useState(false);
  const selectedNode = useGraphStore((s) => s.selectedNode);
  const setSelectedNode = useGraphStore((s) => s.setSelectedNode);
  const highlightPath = useGraphStore((s) => s.highlightPath);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    try {
      const res = await fetch("/api/graph");
      if (!res.ok) throw new Error("刷新失败");
      const data = (await res.json()) as GraphElements;
      setElements(data);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "刷新失败");
    } finally {
      setRefreshing(false);
    }
  }, []);

  function handleSelectNode(nodeId: string | null) {
    if (!nodeId) {
      setSelectedNode(null);
      return;
    }
    const node = elements.nodes.find((n) => n.data.id === nodeId);
    if (node) {
      setSelectedNode(node.data);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">我的关系图谱</h1>
          <p className="text-sm text-muted-foreground">
            {elements.nodes.length} 个节点 · {elements.edges.length} 条关系
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={refresh} disabled={refreshing}>
            <RefreshCw className={refreshing ? "h-4 w-4 animate-spin" : "h-4 w-4"} />
            刷新
          </Button>
          <NewRequestDialog />
          <AddContactDialog />
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <div className="h-[600px] rounded-lg border bg-card">
          <RelationGraph
            elements={elements}
            layout="cose"
            highlightPath={highlightPath}
            onSelectNode={handleSelectNode}
          />
        </div>
        <div className="h-[600px] rounded-lg border bg-card">
          <NodePanel
            node={selectedNode}
            canEdit
            onClose={() => setSelectedNode(null)}
            onChanged={refresh}
          />
        </div>
      </div>
    </div>
  );
}
