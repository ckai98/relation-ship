import { z } from "zod";

/* ============================================================
 * Cytoscape 元素类型
 * ============================================================ */

export interface GraphNodeData {
  id: string; // userId 或 contactId
  label: string;
  kind: "user" | "contact";
  avatarUrl?: string | null;
  bio?: string | null;
  ownerId?: string; // contact 节点的所有者
  note?: string | null;
}

export interface GraphEdgeData {
  id: string; // `${source}->${target}`
  source: string;
  target: string;
  label: string; // 关系标签
  visibilityLevel?: string;
  confirmedAt?: string | null;
  manual?: boolean;
}

export interface GraphElements {
  nodes: { data: GraphNodeData }[];
  edges: { data: GraphEdgeData }[];
}

/* ============================================================
 * Zod Schemas（API 入参校验）
 * ============================================================ */

export const createContactSchema = z.object({
  name: z.string().min(1, "请输入联系人名称").max(40),
  note: z.string().max(200).optional(),
});

export const updateContactSchema = createContactSchema.partial();

export const createContactEdgeSchema = z.object({
  targetContactId: z.string().min(1),
  relationshipLabel: z.string().min(1).max(40).default("认识"),
});

export type CreateContactInput = z.infer<typeof createContactSchema>;
export type UpdateContactInput = z.infer<typeof updateContactSchema>;
export type CreateContactEdgeInput = z.infer<typeof createContactEdgeSchema>;
