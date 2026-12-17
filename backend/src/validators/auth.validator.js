import { z } from "zod";

export const registerSchema = z.object({
    username: z.string()
        .trim()
        .min(3)
        .max(64)
        .regex(/^[a-zA-Z0-9_]+$/)
        .transform((value) => value.toLowerCase()),

    legal_first_name: z.string()
        .trim()
        .min(1)
        .max(80),

    legal_last_name: z.string()
        .trim()
        .max(80)
        .nullable()
        .optional(),

    mobile_no: z.string()
        .trim()
        .regex(/^\+?[0-9]{10,15}$/, "Invalid mobile number"),

    email: z.string()
        .trim()
        .email()
        .max(160)
        .transform((value) => value.toLowerCase()),

    password: z.string()
        .min(8, "Minimum 8 characters required")
        .refine(
            (value) => Buffer.byteLength(value, "utf8") <= 72,
            "Password must not exceed 72 bytes"
        ),

    date_of_birth: z.iso.date()
        .refine(
            (value) => value <= new Date().toISOString().slice(0, 10),
            "Date of birth cannot be in the future"
        )
        .nullable()
        .optional(),
}).strict();

export const loginSchema = z.object({
    identifier: z.string().trim().min(1).max(160).transform((v) => v.toLowerCase()).optional(),
    email: z.string().trim().email().max(160).transform((v) => v.toLowerCase()).optional(),
    username: z.string().trim().min(1).max(64).transform((v) => v.toLowerCase()).optional(),
    password: z.string().min(1, "Password is required"),
}).strict().refine(
    (data) => Boolean(data.identifier || data.email || data.username),
    { message: "Email or username is required", path: ["identifier"] }
);
