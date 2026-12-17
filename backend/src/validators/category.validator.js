import { z } from "zod";

export const categoryIdParamSchema = z.object({
    id: z.coerce.number().int().positive("Invalid category ID"),
});

export const createCategorySchema = z.object({
    category_name: z.string().trim().min(2).max(120),
    commission_percentage: z.number().min(0).max(100).nullable().optional(),
    is_active: z.boolean().optional(),
}).strict();

export const updateCategorySchema = z.object({
    category_name: z.string().trim().min(2).max(120).optional(),
    commission_percentage: z.number().min(0).max(100).nullable().optional(),
    is_active: z.boolean().optional(),
}).strict().refine(
    (data) => Object.keys(data).length > 0,
    { message: "At least one category field must be provided" }
);
