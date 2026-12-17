import { z } from "zod";

export const expertIdParamSchema = z.object({
    id: z.coerce.number().int().positive("Invalid expert ID"),
});

export const createExpertSchema = z.object({
    name: z.string().trim().min(2).max(120),
    email: z.string().trim().email().max(160).transform((v) => v.toLowerCase()),
    mobile_no: z.string().trim().regex(/^\+?[0-9]{10,15}$/, "Invalid mobile number"),
    is_available: z.boolean().optional(),
}).strict();

export const updateExpertSchema = z.object({
    name: z.string().trim().min(2).max(120).optional(),
    email: z.string().trim().email().max(160).transform((v) => v.toLowerCase()).optional(),
    mobile_no: z.string().trim().regex(/^\+?[0-9]{10,15}$/, "Invalid mobile number").optional(),
    is_available: z.boolean().optional(),
}).strict().refine(
    (data) => Object.keys(data).length > 0,
    { message: "At least one expert field must be provided" }
);
