import { z } from "zod";

export const visibilityLevelSchema = z.enum(["immediate", "2-hop", "3-hop"]);
export type VisibilityLevel = z.infer<typeof visibilityLevelSchema>;

export const createRequestSchema = z.object({
  toUserId: z.string().min(1, "请选择目标用户"),
  relationshipLabel: z.string().min(1).max(40).default("朋友"),
  visibilityLevel: visibilityLevelSchema.default("immediate"),
});

export const updateRequestSchema = z.object({
  status: z.enum(["accepted", "rejected"]),
});

export type CreateRequestInput = z.infer<typeof createRequestSchema>;
export type UpdateRequestInput = z.infer<typeof updateRequestSchema>;

/** visibilityLevel → 最大可见跳数 */
export const VISIBILITY_HOPS: Record<string, number> = {
  immediate: 1,
  "2-hop": 2,
  "3-hop": 3,
};
