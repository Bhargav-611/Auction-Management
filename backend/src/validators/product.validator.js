import { z } from "zod";
import { isDocumentTypeValidForCategory } from "../constants/documentTypes.js";

const productDocSchema = z.object({
    document_type: z.string()
        .trim()
        .transform((v) => v.toUpperCase())
        .refine(
            (v) =>
                v !== "EXPERT_VERIFICATION_REPORT" &&
                isDocumentTypeValidForCategory(v, "PRODUCT", { allowCommon: true }),
            "Invalid document type for seller PRODUCT upload"
        ),
    document_link: z.string().trim().min(1).max(2048),
}).strict();

const expertDocSchema = z.object({
    document_type: z.string()
        .trim()
        .transform((v) => v.toUpperCase())
        .refine(
            (v) => v === "EXPERT_VERIFICATION_REPORT",
            "Experts can only upload EXPERT_VERIFICATION_REPORT"
        ),
    document_link: z.string().trim().min(1).max(2048),
}).strict();

export const productIdParamSchema = z.object({
    id: z.coerce.number().int().positive("Invalid product ID"),
});

export const verificationRequestIdParamSchema = z.object({
    id: z.coerce.number().int().positive("Invalid verification request ID"),
});

export const createProductSchema = z.object({
    category_id: z.coerce.number().int().positive("Valid category_id is required"),
    title: z.string().trim().min(3).max(200),
    brand: z.string().trim().max(120).nullable().optional(),
    serial_number: z.string().trim().max(120).nullable().optional(),
    description: z.string().trim().min(10, "Description must be at least 10 characters"),
    condition: z.enum(["NEW", "MINT", "USED"]).default("USED"),
    documents: z.array(productDocSchema).max(20).optional(),
}).strict();

export const updateProductSchema = z.object({
    category_id: z.coerce.number().int().positive().optional(),
    title: z.string().trim().min(3).max(200).optional(),
    brand: z.string().trim().max(120).nullable().optional(),
    serial_number: z.string().trim().max(120).nullable().optional(),
    description: z.string().trim().min(10).optional(),
    condition: z.enum(["NEW", "MINT", "USED"]).optional(),
}).strict().refine(
    (data) => Object.keys(data).length > 0,
    { message: "At least one product field must be provided" }
);

export const unlistProductSchema = z.object({
    remarks: z.string().trim().min(3, "Remarks are required to unlist a product").max(1000),
}).strict();

export const createVerificationRequestSchema = z.object({
    expert_id: z.coerce.number().int().positive("Valid expert_id is required"),
}).strict();

export const expertAccessSchema = z.object({
    token: z.string().trim().min(10, "Verification token is required"),
}).strict();

export const expertSubmitSchema = z.object({
    token: z.string().trim().min(10, "Verification token is required"),
    decision: z.enum(["APPROVED", "REJECTED"]),
    estimated_min_price: z.number().positive().optional(),
    estimated_max_price: z.number().positive().optional(),
    remarks: z.string().trim().min(3, "Verification remarks are required").max(2000),
    documents: z.array(expertDocSchema).max(10).optional(),
}).strict().superRefine((data, ctx) => {
    if (data.decision === "APPROVED") {
        if (data.estimated_min_price === undefined || data.estimated_max_price === undefined) {
            ctx.addIssue({
                code: "custom",
                path: ["estimated_min_price"],
                message: "Estimated min and max prices are required when approving",
            });
        } else if (data.estimated_max_price < data.estimated_min_price) {
            ctx.addIssue({
                code: "custom",
                path: ["estimated_max_price"],
                message: "estimated_max_price must be greater than or equal to estimated_min_price",
            });
        }
    }
});
