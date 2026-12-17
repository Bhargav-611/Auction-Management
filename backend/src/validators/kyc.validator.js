import { z } from "zod";
import { isDocumentTypeValidForCategory } from "../constants/documentTypes.js";

const kycDocumentSchema = z.object({
    document_type: z.string()
        .trim()
        .transform((v) => v.toUpperCase())
        .refine(
            (v) => isDocumentTypeValidForCategory(v, "KYC", { allowCommon: true }),
            "Invalid document type for KYC category"
        ),
    document_link: z.string().trim().min(1).max(2048),
}).strict();

export const kycIdParamSchema = z.object({
    id: z.coerce.number().int().positive("Invalid KYC ID"),
});

export const submitKycSchema = z.object({
    account_holder_name: z.string().trim().min(2).max(120),
    ifsc_code: z.string()
        .trim()
        .transform((v) => v.toUpperCase())
        .refine(
            (v) => /^[A-Z]{4}0[A-Z0-9]{6}$/.test(v),
            "Invalid IFSC code format (e.g. HDFC0001234)"
        ),
    documents: z.array(kycDocumentSchema).max(10).optional(),
}).strict();

export const resubmitKycSchema = z.object({
    account_holder_name: z.string().trim().min(2).max(120).optional(),
    ifsc_code: z.string()
        .trim()
        .transform((v) => v.toUpperCase())
        .refine(
            (v) => /^[A-Z]{4}0[A-Z0-9]{6}$/.test(v),
            "Invalid IFSC code format (e.g. HDFC0001234)"
        )
        .optional(),
    documents: z.array(kycDocumentSchema).min(1).max(10).optional(),
}).strict();

export const reviewKycSchema = z.object({
    status: z.enum(["APPROVED", "REJECTED"]),
    admin_remarks: z.string().trim().max(1000).nullable().optional(),
}).strict().refine(
    (data) => data.status !== "REJECTED" || Boolean(data.admin_remarks && data.admin_remarks.length > 0),
    { message: "Admin remarks are required when rejecting KYC", path: ["admin_remarks"] }
);
