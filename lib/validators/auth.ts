import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().email("请输入合法邮箱"),
  password: z.string().min(6, "密码至少 6 位"),
});

export const registerSchema = z.object({
  name: z.string().min(1, "请输入昵称").max(40, "昵称过长"),
  email: z.string().email("请输入合法邮箱"),
  password: z.string().min(6, "密码至少 6 位"),
  bio: z.string().max(200, "简介最多 200 字").optional(),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
