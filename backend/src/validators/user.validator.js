import { z } from "zod";

export const updateProfileSchema = z.object({
    username: z.string()
        .trim()
        .min(3)
        .max(64)
        .regex(/^[a-zA-Z0-9_]+$/)
        .transform((value) => value.toLowerCase())
        .optional(),

    legal_first_name: z.string()
        .trim()
        .min(1)
        .max(80)
        .optional(),

    legal_last_name: z.string()
        .trim()
        .max(80)
        .nullable()
        .optional(),

    mobile_no: z.string()
        .trim()
        .regex(/^\+?[0-9]{10,15}$/, "Invalid mobile number")
        .optional(),

    date_of_birth: z.iso.date()
        .refine(
            (value) => value <= new Date().toISOString().slice(0, 10),
            "Date of birth cannot be in the future"
        )
        .nullable()
        .optional(),
}).strict().refine(
    (data) => Object.keys(data).length > 0,
    { message: "At least one profile field must be provided" }
);

export const bankDetailsSchema = z.object({
    account_holder_name: z.string()
        .trim()
        .min(2, "Account holder name must be at least 2 characters")
        .max(120),

    ifsc_code: z.string()
        .trim()
        .transform((value) => value.toUpperCase())
        .refine(
            (value) => /^[A-Z]{4}0[A-Z0-9]{6}$/.test(value),
            "Invalid IFSC code format (e.g. HDFC0001234)"
        ),
}).strict();
