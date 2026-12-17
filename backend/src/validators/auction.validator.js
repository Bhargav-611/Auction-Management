import { z } from "zod";

export const auctionIdParamSchema = z.object({
    id: z.coerce.number().int().positive("Invalid auction ID"),
});

export const participationIdParamSchema = z.object({
    id: z.coerce.number().int().positive("Invalid participation ID"),
});

const AUCTION_TYPES = ["Open-bid", "First-price sealed", "Second-price sealed", "Buy Now"];

export const createAuctionSchema = z.object({
    product_request_id: z.coerce.number().int().positive(),
    auction_type: z.enum(AUCTION_TYPES),
    base_price: z.number().positive("base_price must be greater than 0"),
    minimum_bid_increment: z.number().min(0).default(0),
    maximum_bid_limit: z.number().positive().nullable().optional(),
    start_time: z.iso.datetime({ offset: true }).or(z.string().datetime()),
    end_time: z.iso.datetime({ offset: true }).or(z.string().datetime()),
    proxy_bidding_enabled: z.boolean().optional(),
    buy_now_enabled: z.boolean().optional(),
    buy_now_price: z.number().positive().nullable().optional(),
    anti_sniping_enabled: z.boolean().optional(),
    anti_sniping_seconds: z.number().int().min(5).max(600).optional(),
    extending_seconds: z.number().int().min(15).max(3600).optional(),
    security_deposit_percentage: z.number().min(0).max(100).optional(),
    entry_fee: z.number().min(0).optional(),
    price_reduction_enabled: z.boolean().optional(),
    price_reduction_percentage: z.number().min(0).max(100).nullable().optional(),
    payment_deadline_hours: z.number().int().min(1).max(720).optional(),
}).strict().superRefine((data, ctx) => {
    if (new Date(data.end_time) <= new Date(data.start_time)) {
        ctx.addIssue({
            code: "custom",
            path: ["end_time"],
            message: "end_time must be after start_time",
        });
    }
    if (data.maximum_bid_limit !== null && data.maximum_bid_limit !== undefined && data.maximum_bid_limit < data.base_price) {
        ctx.addIssue({
            code: "custom",
            path: ["maximum_bid_limit"],
            message: "maximum_bid_limit cannot be less than base_price",
        });
    }
    if (data.buy_now_enabled) {
        if (data.buy_now_price === null || data.buy_now_price === undefined || data.buy_now_price < data.base_price) {
            ctx.addIssue({
                code: "custom",
                path: ["buy_now_price"],
                message: "buy_now_price must be at least base_price when Buy Now is enabled",
            });
        }
    }
});

export const updateAuctionSchema = z.object({
    auction_type: z.enum(AUCTION_TYPES).optional(),
    base_price: z.number().positive().optional(),
    minimum_bid_increment: z.number().min(0).optional(),
    maximum_bid_limit: z.number().positive().nullable().optional(),
    start_time: z.string().datetime().optional(),
    end_time: z.string().datetime().optional(),
    proxy_bidding_enabled: z.boolean().optional(),
    buy_now_enabled: z.boolean().optional(),
    buy_now_price: z.number().positive().nullable().optional(),
    anti_sniping_enabled: z.boolean().optional(),
    anti_sniping_seconds: z.number().int().min(5).max(600).optional(),
    extending_seconds: z.number().int().min(15).max(3600).optional(),
    security_deposit_percentage: z.number().min(0).max(100).optional(),
    entry_fee: z.number().min(0).optional(),
    price_reduction_enabled: z.boolean().optional(),
    price_reduction_percentage: z.number().min(0).max(100).nullable().optional(),
    payment_deadline_hours: z.number().int().min(1).max(720).optional(),
}).strict().refine(
    (data) => Object.keys(data).length > 0,
    { message: "At least one auction field must be provided" }
);

export const cancelAuctionSchema = z.object({
    cancellation_reason: z.string().trim().min(3, "Cancellation reason is required").max(1000),
}).strict();

export const reauctionSchema = z.object({
    start_time: z.string().datetime(),
    end_time: z.string().datetime(),
    base_price: z.number().positive().optional(),
}).strict().refine(
    (data) => new Date(data.end_time) > new Date(data.start_time),
    { message: "end_time must be after start_time", path: ["end_time"] }
);

export const unlistAuctionSchema = z.object({
    reason: z.string().trim().min(3, "Reason is required").max(1000),
}).strict();

export const joinAuctionSchema = z.object({
    accept_terms: z.literal(true, {
        error: "You must accept the auction terms to join",
    }),
    payment_method: z.string().trim().max(32).optional(),
    confirm_payment: z.boolean().optional(),
    proxy_bidding_enabled: z.boolean().optional(),
    max_proxy_bid_price: z.number().positive().nullable().optional(),
}).strict().superRefine((data, ctx) => {
    if (data.proxy_bidding_enabled && (!data.max_proxy_bid_price || data.max_proxy_bid_price <= 0)) {
        ctx.addIssue({
            code: "custom",
            path: ["max_proxy_bid_price"],
            message: "max_proxy_bid_price must be positive when proxy bidding is enabled",
        });
    }
});

export const proxyBidConfigSchema = z.object({
    proxy_bidding_enabled: z.boolean(),
    max_proxy_bid_price: z.number().positive().nullable().optional(),
}).strict().superRefine((data, ctx) => {
    if (data.proxy_bidding_enabled && (!data.max_proxy_bid_price || data.max_proxy_bid_price <= 0)) {
        ctx.addIssue({
            code: "custom",
            path: ["max_proxy_bid_price"],
            message: "max_proxy_bid_price must be positive when proxy bidding is enabled",
        });
    }
});

export const placeBidSchema = z.object({
    bid_amount: z.number().positive("Bid amount must be greater than 0"),
}).strict();
