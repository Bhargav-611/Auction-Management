import { z } from "zod";

export const addressIdParamSchema = z.object({
    id: z.coerce.number().int().positive("Invalid address ID"),
});

export const createAddressSchema = z.object({
    address_line: z.string().trim().min(5, "Address line must be at least 5 characters").max(500),
    city: z.string().trim().min(2).max(80),
    state: z.string().trim().min(2).max(80),
    country: z.string().trim().min(2).max(80).default("India"),
    pincode: z.string().trim().regex(/^[A-Za-z0-9\-\s]{4,20}$/, "Invalid pincode"),
}).strict();

export const updateAddressSchema = z.object({
    address_line: z.string().trim().min(5).max(500).optional(),
    city: z.string().trim().min(2).max(80).optional(),
    state: z.string().trim().min(2).max(80).optional(),
    country: z.string().trim().min(2).max(80).optional(),
    pincode: z.string().trim().regex(/^[A-Za-z0-9\-\s]{4,20}$/, "Invalid pincode").optional(),
}).strict().refine(
    (data) => Object.keys(data).length > 0,
    { message: "At least one address field must be provided" }
);
