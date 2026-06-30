import type { Stylesheet } from "cytoscape";

/** Cytoscape 节点/边样式表，与 Tailwind 主题色变量对齐 */
export const cytoscapeStyle: Stylesheet[] = [
  {
    selector: "node",
    style: {
      "background-color": "#e2e8f0",
      "background-opacity": 1,
      label: "data(label)",
      color: "#0f172a",
      "font-size": "12px",
      "text-valign": "bottom",
      "text-halign": "center",
      "text-margin-y": 6,
      width: 48,
      height: 48,
      "border-width": 2,
      "border-color": "#94a3b8",
    },
  },
  {
    selector: 'node[kind = "user"]',
    style: {
      "background-color": "#3b82f6",
      "background-opacity": 0.9,
      color: "#fff",
      "border-color": "#1d4ed8",
    },
  },
  {
    selector: 'node[kind = "contact"]',
    style: {
      "background-color": "#cbd5e1",
      "border-color": "#64748b",
      "border-style": "dashed",
    },
  },
  {
    selector: "node:selected",
    style: {
      "border-width": 4,
      "border-color": "#0ea5e9",
    },
  },
  {
    selector: "edge",
    style: {
      width: 2,
      "line-color": "#94a3b8",
      "target-arrow-color": "#94a3b8",
      "target-arrow-shape": "none",
      "curve-style": "bezier",
      label: "data(label)",
      "font-size": "10px",
      "text-rotation": "autorotate",
      "text-background-color": "#fff",
      "text-background-padding": 2,
      "text-background-opacity": 0.8,
    },
  },
  {
    selector: ".highlighted",
    style: {
      "background-color": "#f59e0b",
      "border-color": "#d97706",
      "border-width": 4,
      "line-color": "#f59e0b",
      width: 4,
      "target-arrow-color": "#f59e0b",
      "transition-property":
        "background-color, line-color, border-color, width",
      "transition-duration": "0.4s",
    },
  },
  {
    selector: ".faded",
    style: {
      opacity: 0.2,
    },
  },
];
