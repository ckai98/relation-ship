"use client";

import { create } from "zustand";
import type { GraphElements, GraphNodeData } from "@/lib/validators/graph";

interface GraphState {
  /** 当前选中节点（用于 NodePanel 展示） */
  selectedNode: GraphNodeData | null;
  /** 编辑模式（dialog 开关） */
  editing: boolean;
  /** 高亮路径（六度分隔结果） */
  highlightPath: GraphElements | null;
  /** 是否正在查询路径 */
  queryingPath: boolean;

  setSelectedNode: (node: GraphNodeData | null) => void;
  setEditing: (open: boolean) => void;
  setHighlightPath: (path: GraphElements | null) => void;
  setQueryingPath: (v: boolean) => void;
  clearSelection: () => void;
}

export const useGraphStore = create<GraphState>((set) => ({
  selectedNode: null,
  editing: false,
  highlightPath: null,
  queryingPath: false,

  setSelectedNode: (node) => set({ selectedNode: node }),
  setEditing: (open) => set({ editing: open }),
  setHighlightPath: (path) => set({ highlightPath: path }),
  setQueryingPath: (v) => set({ queryingPath: v }),
  clearSelection: () => set({ selectedNode: null, editing: false }),
}));
