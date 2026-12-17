import { z } from "zod";
import { isDocumentTypeValidForCategory } from "../constants/documentTypes.js";

const disputeDocSchema = z.object({
    document_type: z.string()
        .trim()
        .transform((v) => v.toUpperCase())
        .refine(
            (v) => isDocumentTypeValidForCategory(v, "DISPUTE", { allowCommon: true }),
            "Invalid document type for DISPUTE category"
        ),
    document_link: z.string().trim().min(1).max(2048),
}).strict();

export const disputeIdParamSchema = z.object({
    id: z.coerce.number().int().positive("Invalid dispute ID"),
});

export const createDisputeSchema = z.object({
    order_id: z.coerce.number().int().positive().nullable().optional(),
    auction_id: z.coerce.number().int().positive().nullable().optional(),
    transaction_id: z.coerce.number().int().positive().nullable().optional(),
    subject: z.string().trim().min(3).max(48),
    description: z.string().trim().min(10).max(3000),
    documents: z.array(disputeDocSchema).max(10).optional(),
}).strict().refine(
    (data) => Boolean(data.order_id || data.auction_id || data.transaction_id),
    { message: "At least one of order_id, auction_id, or transaction_id is required" }
);

export const submitEvidenceSchema = z.object({
    documents: z.array(disputeDocSchema).min(1).max(10),
    note: z.string().trim().max(1000).optional(),
}).strict();

export const disputeMessageSchema = z.object({
    message: z.string().trim().min(1, "Message cannot be empty").max(2000),
}).strict();

export const disputeProposalSchema = z.object({
    proposed_resolution: z.string().trim().min(3).max(120),
    details: z.string().trim().min(3).max(1500),
}).strict();

export const resolveDisputeSchema = z.object({
    resolution_note: z.string().trim().min(3).max(1000).optional(),
}).strict();

export const adminInterveneDisputeSchema = z.object({
    status: z.enum(["IN_REVIEW", "EVIDENCE_REQUIRED", "RESOLVED", "REJECTED"]),
    remarks: z.string().trim().min(5, "Intervention remarks are required").max(2000),
    refund_buyer: z.boolean().optional(),
}).strict();
