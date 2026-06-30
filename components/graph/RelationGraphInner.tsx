"use client";

import { useEffect, useRef } from "react";
import cytoscape, { type Core, type ElementDefinition } from "cytoscape";
import { cytoscapeStyle } from "@/lib/cytoscape/style";
import type { GraphElements } from "@/lib/validators/graph";

interface RelationGraphInnerProps {
  elements: GraphElements;
  layout?: "cose" | "concentric" | "breadthfirst" | "circle";
  highlightPath?: GraphElements | null;
  onSelectNode?: (nodeId: string | null) => void;
}

function toCytoscapeElements(elements: GraphElements): ElementDefinition[] {
  return [
    ...elements.nodes.map((n) => ({ data: n.data })),
    ...elements.edges.map((e) => ({ data: e.data })),
  ];
}

export default function RelationGraphInner({
  elements,
  layout = "cose",
  highlightPath,
  onSelectNode,
}: RelationGraphInnerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const cyRef = useRef<Core | null>(null);
  // 用 ref 持有最新的 onSelectNode，避免 tap 回调闭包陈旧
  const onSelectNodeRef = useRef(onSelectNode);
  useEffect(() => {
    onSelectNodeRef.current = onSelectNode;
  }, [onSelectNode]);

  // 初始化 Cytoscape 实例（仅一次）
  useEffect(() => {
    if (!containerRef.current) return;

    const cy = cytoscape({
      container: containerRef.current,
      elements: toCytoscapeElements(elements),
      style: cytoscapeStyle,
      layout: { name: layout, animate: true, padding: 40, idealEdgeLength: 120 },
      minZoom: 0.3,
      maxZoom: 3,
      wheelSensitivity: 0.3,
    });
    cyRef.current = cy;

    cy.on("tap", "node", (evt) => {
      onSelectNodeRef.current?.(evt.target.id());
    });
    cy.on("tap", (evt) => {
      // 点击空白区域取消选中
      if (evt.target === cy) {
        onSelectNodeRef.current?.(null);
      }
    });

    return () => {
      cy.destroy();
      cyRef.current = null;
    };
    // 仅初始化一次；elements/layout 变化由下面的 effect 处理
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // elements 变化时重载并重排（跳过首次，避免与初始化重复跑 layout）
  const isFirstRender = useRef(true);
  useEffect(() => {
    const cy = cyRef.current;
    if (!cy) return;
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    cy.elements().remove();
    cy.add(toCytoscapeElements(elements));
    cy.layout({
      name: layout,
      animate: true,
      padding: 40,
      idealEdgeLength: 120,
    }).run();
  }, [elements, layout]);

  // 高亮路径变化
  useEffect(() => {
    const cy = cyRef.current;
    if (!cy) return;
    cy.elements().removeClass("highlighted faded");

    if (highlightPath && highlightPath.nodes.length > 0) {
      const pathNodeIds = new Set(highlightPath.nodes.map((n) => n.data.id));
      const pathEdgeIds = new Set(highlightPath.edges.map((e) => e.data.id));

      cy.elements().forEach((el) => {
        if (el.isNode() && pathNodeIds.has(el.id())) {
          el.addClass("highlighted");
        } else if (el.isEdge() && pathEdgeIds.has(el.id())) {
          el.addClass("highlighted");
        } else {
          el.addClass("faded");
        }
      });

      // 居中并缩放到路径
      const pathEls = cy.elements(".highlighted");
      if (pathEls.length > 0) {
        cy.animate({
          fit: { eles: pathEls, padding: 80 },
          duration: 600,
        });
      }
    }
  }, [highlightPath]);

  return <div ref={containerRef} className="h-full w-full" />;
}
