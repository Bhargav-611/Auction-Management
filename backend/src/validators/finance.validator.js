import { z } from "zod";

export const financeIdParamSchema = z.object({
    id: z.coerce.number().int().positive("Invalid ID"),
});

export const initiatePaymentSchema = z.object({
    transaction_type: z.enum(["SECURITY_DEPOSIT", "ENTRY_FEE", "FINAL_PAYMENT"]),
    auction_id: z.coerce.number().int().positive().optional(),
    order_id: z.coerce.number().int().positive().optional(),
    payment_method: z.string().trim().min(2).max(32).default("ONLINE"),
    confirm_payment: z.boolean().optional(),
}).strict().superRefine((data, ctx) => {
    if (data.transaction_type === "FINAL_PAYMENT" && !data.order_id) {
        ctx.addIssue({
            code: "custom",
            path: ["order_id"],
            message: "order_id is required for FINAL_PAYMENT",
        });
    }
    if (["SECURITY_DEPOSIT", "ENTRY_FEE"].includes(data.transaction_type) && !data.auction_id) {
        ctx.addIssue({
            code: "custom",
            path: ["auction_id"],
            message: "auction_id is required for participation payments",
        });
    }
});

export const paymentWebhookSchema = z.object({
    transaction_id: z.coerce.number().int().positive(),
    status: z.enum(["SUCCESS", "FAILED"]),
    payment_method: z.string().trim().max(32).optional(),
}).strict();

export const payOrderSchema = z.object({
    payment_method: z.string().trim().min(2).max(32).default("ONLINE"),
    confirm_payment: z.boolean().default(true),
}).strict();

export const updateOrderAddressSchema = z.object({
    address_id: z.coerce.number().int().positive("Valid address_id is required"),
}).strict();

export const shipmentSchema = z.object({
    courier_name: z.string().trim().min(2).max(120),
    tracking_number: z.string().trim().min(4).max(80),
}).strict();

export const updateShipmentSchema = z.object({
    courier_name: z.string().trim().min(2).max(120).optional(),
    tracking_number: z.string().trim().min(4).max(80).optional(),
}).strict().refine(
    (data) => Object.keys(data).length > 0,
    { message: "At least one shipment field must be provided" }
);

export const shipmentWebhookSchema = z.object({
    order_id: z.coerce.number().int().positive(),
    order_status: z.enum(["DISPATCHED", "DELIVERED"]),
    tracking_number: z.string().trim().max(80).optional(),
    delivery_date: z.string().datetime().optional(),
}).strict();

export const settlementWebhookSchema = z.object({
    transaction_id: z.coerce.number().int().positive(),
    status: z.enum(["SUCCESS", "FAILED"]),
}).strict();
