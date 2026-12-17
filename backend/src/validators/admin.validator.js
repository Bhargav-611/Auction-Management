import { z } from "zod";

export const adminUserIdParamSchema = z.object({
    id: z.coerce.number().int().positive("Invalid user ID"),
});

export const updateUserStatusSchema = z.object({
    status: z.enum(["ACTIVE", "SUSPENDED", "BLOCKED"]),
}).strict();

export const updateSettingsSchema = z.object({
    default_commission_percentage: z.number().min(0).max(100).optional(),
    max_kyc_resubmissions: z.number().int().min(1).max(20).optional(),
    max_product_resubmissions: z.number().int().min(1).max(20).optional(),
    min_registration_hours: z.number().int().min(0).max(720).optional(),
    min_auction_duration_minutes: z.number().int().min(1).max(10080).optional(),
    max_auction_duration_days: z.number().int().min(1).max(90).optional(),
    min_eligible_participants: z.number().int().min(1).max(100).optional(),
    reauction_limit_hours: z.number().int().min(0).max(720).optional(),
    terms_policy: z.string().trim().min(10).max(10000).optional(),
}).strict().refine(
    (data) => Object.keys(data).length > 0,
    { message: "At least one setting must be provided" }
);

export const updateCommissionSchema = z.object({
    default_commission_percentage: z.number().min(0).max(100).optional(),
    category_id: z.coerce.number().int().positive().optional(),
    category_commission_percentage: z.number().min(0).max(100).nullable().optional(),
}).strict().refine(
    (data) =>
        data.default_commission_percentage !== undefined ||
        (data.category_id !== undefined && data.category_commission_percentage !== undefined),
    { message: "Provide default_commission_percentage or category_id with category_commission_percentage" }
);
