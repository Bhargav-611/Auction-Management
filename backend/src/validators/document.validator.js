import { z } from "zod";
import {
    DOCUMENT_CATEGORIES,
    isDocumentTypeValidForCategory,
    isDocumentTypeValidForEntity,
} from "../constants/documentTypes.js";

export const ENTITY_NAMES = [
    "USER",
    "KYC",
    "PRODUCT",
    "PRODUCT_REQUEST",
    "ORDER",
    "TRANSACTION",
    "INVOICE",
    "DISPUTE",
];

export const documentIdParamSchema = z.object({
    id: z.coerce.number().int().positive("Invalid document ID"),
});

export const uploadDocumentSchema = z.object({
    entity_name: z.string()
        .trim()
        .transform((v) => v.toUpperCase())
        .refine((v) => ENTITY_NAMES.includes(v), "Invalid entity_name"),
    entity_id: z.coerce.number().int().positive("Invalid entity_id"),
    category: z.string()
        .trim()
        .transform((v) => v.toUpperCase())
        .refine((v) => DOCUMENT_CATEGORIES.includes(v), "Invalid document category")
        .optional(),
    document_type: z.string()
        .trim()
        .transform((v) => v.toUpperCase())
        .refine((v) => v.length > 0, "Document type is required"),
    document_link: z.string().trim().min(1).max(2048).optional(),
}).strict().superRefine((data, ctx) => {
    if (data.category) {
        if (!isDocumentTypeValidForCategory(data.document_type, data.category, { allowCommon: true })) {
            ctx.addIssue({
                code: "custom",
                path: ["document_type"],
                message: `Document type '${data.document_type}' is not valid for category '${data.category}'`,
            });
        }
    }

    if (!isDocumentTypeValidForEntity(data.entity_name, data.document_type)) {
        ctx.addIssue({
            code: "custom",
            path: ["document_type"],
            message: `Document type '${data.document_type}' is not valid for entity '${data.entity_name}'`,
        });
    }

    if (data.entity_name === "PRODUCT" && data.document_type === "EXPERT_VERIFICATION_REPORT") {
        ctx.addIssue({
            code: "custom",
            path: ["document_type"],
            message: "Users cannot upload EXPERT_VERIFICATION_REPORT for products",
        });
    }

    if (data.entity_name === "PRODUCT_REQUEST" && data.document_type !== "EXPERT_VERIFICATION_REPORT") {
        ctx.addIssue({
            code: "custom",
            path: ["document_type"],
            message: "Only EXPERT_VERIFICATION_REPORT is allowed for expert verification requests",
        });
    }
});
