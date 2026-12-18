import pool from "../config/db.js";
import * as auctionRepository from "../repositories/auction.repository.js";
import * as productRepository from "../repositories/product.repository.js";
import {
    applyAntiSnipingTx,
    finalizeAuctionTx,
    flushSocketEvents,
    scheduleProxyBidding,
    syncAuctionStatuses,
} from "../utils/auctionEngine.js";
import { createNotification } from "../utils/notifications.js";
import { recordAudit } from "../utils/auditLogger.js";
import AppError from "../utils/AppError.js";

function roundCurrency(value) {
    return Math.round(Number(value) * 100) / 100;
}

async function validateScheduleRules(startTime, endTime) {
    const start = new Date(startTime);
    const end = new Date(endTime);
    if (end <= start) {
        throw new AppError("end_time must be after start_time", 400);
    }

    const psRes = await pool.query(
        "SELECT min_auction_duration_minutes, max_auction_duration_days FROM platform_settings WHERE id = 1 LIMIT 1"
    );
    const minMinutes = Number(psRes.rows[0]?.min_auction_duration_minutes ?? 30);
    const maxDays = Number(psRes.rows[0]?.max_auction_duration_days ?? 7);

    const diffMinutes = (end.getTime() - start.getTime()) / 60000;
    if (diffMinutes < minMinutes) {
        throw new AppError(`Auction duration must be at least ${minMinutes} minutes`, 400);
    }
    if (diffMinutes > maxDays * 24 * 60) {
        throw new AppError(`Auction duration cannot exceed ${maxDays} days`, 400);
    }
}

export const listPublicAuctions = async (req, res, next) => {
    try {
        await syncAuctionStatuses(req.app.get("io"));

        const status = typeof req.query.status === "string" ? req.query.status.trim().toUpperCase() : undefined;
        const categoryId = req.query.category_id ? Number(req.query.category_id) : undefined;
        const auctionType = typeof req.query.auction_type === "string" ? req.query.auction_type.trim() : undefined;
        const search = typeof req.query.search === "string" ? req.query.search.trim() : undefined;
        const page = Math.max(1, Number.parseInt(String(req.query.page || "1"), 10) || 1);
        const limit = Math.min(100, Math.max(1, Number.parseInt(String(req.query.limit || "20"), 10) || 20));

        const data = await auctionRepository.findPublicAuctions({
            status: status || undefined,
            category_id: categoryId,
            auction_type: auctionType || undefined,
            search: search || undefined,
            page,
            limit,
        });

        return res.status(200).json({ success: true, data });
    } catch (error) {
        return next(error);
    }
};

export const listPastSales = async (req, res, next) => {
    try {
        await syncAuctionStatuses(req.app.get("io"));

        const categoryId = req.query.category_id ? Number(req.query.category_id) : undefined;
        const search = typeof req.query.search === "string" ? req.query.search.trim() : undefined;
        const page = Math.max(1, Number.parseInt(String(req.query.page || "1"), 10) || 1);
        const limit = Math.min(100, Math.max(1, Number.parseInt(String(req.query.limit || "20"), 10) || 20));

        const data = await auctionRepository.findPastSales({
            category_id: categoryId,
            search: search || undefined,
            page,
            limit,
        });

        return res.status(200).json({ success: true, data });
    } catch (error) {
        return next(error);
    }
};

export const getMyAuctions = async (req, res, next) => {
    try {
        await syncAuctionStatuses(req.app.get("io"));
        const status = typeof req.query.status === "string" ? req.query.status.trim().toUpperCase() : undefined;
        const items = await auctionRepository.findBySellerId(req.user.user_id, {
            status: status || undefined,
        });
        return res.status(200).json({ success: true, data: items });
    } catch (error) {
        return next(error);
    }
};

export const getAuctionById = async (req, res, next) => {
    try {
        await syncAuctionStatuses(req.app.get("io"));

        const auction = await auctionRepository.findById(req.params.id);
        if (!auction) {
            throw new AppError("Auction not found", 404);
        }

        const isAdmin = req.user?.role === "ADMIN";
        const isOwner = req.user && String(auction.seller_id) === String(req.user.user_id);

        if (auction.status === "DRAFT" && !isAdmin && !isOwner) {
            throw new AppError("Auction not found", 404);
        }

        const [allDocuments, result] = await Promise.all([
            productRepository.findProductDocuments(auction.product_id, { includeExpertReports: true }),
            auction.status === "COMPLETED"
                ? auctionRepository.findResultByAuctionId(auction.auction_id)
                : Promise.resolve(null),
        ]);

        const isWinner = Boolean(
            req.user &&
                result &&
                result.result_status === "SOLD" &&
                String(result.winner_user_id) === String(req.user.user_id)
        );
        const canViewAllDocuments = Boolean(isAdmin || isOwner || isWinner);
        const PUBLIC_LOT_DOC_TYPES = new Set([
            "PRODUCT_IMAGE",
            "PRODUCT_VIDEO",
            "EXPERT_VERIFICATION_REPORT",
        ]);
        const documents = canViewAllDocuments
            ? allDocuments
            : allDocuments.filter((d) => PUBLIC_LOT_DOC_TYPES.has(d.document_type));

        const showHighestBid =
            auction.auction_type === "Open-bid" ||
            auction.status === "COMPLETED" ||
            isAdmin ||
            isOwner;

        const { highest_bid, ...rest } = auction;
        return res.status(200).json({
            success: true,
            data: {
                ...rest,
                winner_user_id: result?.winner_user_id ?? null,
                highest_bid: showHighestBid ? highest_bid : null,
                documents,
            },
        });
    } catch (error) {
        return next(error);
    }
};

async function lockAndValidateProductForAuctionTx(
    client,
    productId,
    sellerId,
    { mode = "create", expectedLatestAuctionId = null } = {}
) {
    const prodRes = await client.query(
        "SELECT * FROM products WHERE product_id = $1 AND deleted_at IS NULL FOR UPDATE",
        [productId]
    );
    const product = prodRes.rows[0];
    if (!product) {
        throw new AppError("Product not found", 404);
    }
    if (String(product.user_id) !== String(sellerId)) {
        throw new AppError("Forbidden: you do not own this product", 403);
    }
    if (product.status !== "APPROVED" || !product.listed) {
        throw new AppError("Only expert-approved and listed products can be configured for auction", 409);
    }

    const reqRes = await client.query(
        `SELECT product_request_id
         FROM product_requests
         WHERE product_id = $1 AND deleted_at IS NULL AND expert_decision = 'APPROVED'
         ORDER BY product_request_id DESC
         LIMIT 1`,
        [productId]
    );
    if (!reqRes.rows[0]) {
        throw new AppError("Only expert-approved products can be configured for auction", 409);
    }

    if (product.reauction_allowed_at && new Date(product.reauction_allowed_at) > new Date()) {
        throw new AppError(
            `Reauction cooldown active until ${new Date(product.reauction_allowed_at).toISOString()}`,
            409
        );
    }

    const existingRes = await client.query(
        `SELECT a.auction_id, a.status, r.result_status
         FROM auctions a
         LEFT JOIN results r ON r.auction_id = a.auction_id
         WHERE a.product_id = $1 AND a.deleted_at IS NULL
         ORDER BY a.auction_id DESC`,
        [productId]
    );
    const existingAuctions = existingRes.rows;

    if (existingAuctions.some((row) => ["DRAFT", "UPCOMING", "LIVE"].includes(row.status))) {
        throw new AppError("An open auction already exists for this product", 409);
    }
    if (existingAuctions.some((row) => row.result_status === "SOLD")) {
        throw new AppError("This product has already been sold and cannot be auctioned again", 409);
    }
    if (mode === "create" && existingAuctions.length > 0) {
        throw new AppError(
            "An auction already exists for this product. Use re-auction on your latest unsold or cancelled auction instead.",
            409
        );
    }
    if (
        mode === "reauction" &&
        expectedLatestAuctionId !== null &&
        existingAuctions[0] &&
        String(existingAuctions[0].auction_id) !== String(expectedLatestAuctionId)
    ) {
        throw new AppError("Only the latest auction for this product can be reauctioned", 409);
    }

    return product;
}

export const createAuction = async (req, res, next) => {
    const client = await pool.connect();
    try {
        await validateScheduleRules(req.body.start_time, req.body.end_time);

        await client.query("BEGIN");
        const product = await lockAndValidateProductForAuctionTx(
            client,
            req.body.product_id,
            req.user.user_id,
            { mode: "create" }
        );

        const auction = await auctionRepository.createAuction(
            { ...req.body, product_id: product.product_id },
            client
        );
        await client.query("COMMIT");

        recordAudit({
            actorId: req.user.user_id,
            actorName: req.user.username,
            actorRole: req.user.role,
            action: "CREATE_AUCTION_DRAFT",
            entityType: "AUCTION",
            entityId: auction.auction_id,
        });

        return res.status(201).json({
            success: true,
            message: "Auction draft created",
            data: auction,
        });
    } catch (error) {
        await client.query("ROLLBACK").catch(() => {});
        if (error?.code === "23505" && error?.constraint === "idx_auctions_one_open_per_product") {
            return next(new AppError("An open auction already exists for this product", 409));
        }
        return next(error);
    } finally {
        client.release();
    }
};

export const updateAuction = async (req, res, next) => {
    try {
        const auction = await auctionRepository.findById(req.params.id);
        if (!auction) {
            throw new AppError("Auction not found", 404);
        }
        if (String(auction.seller_id) !== String(req.user.user_id)) {
            throw new AppError("Forbidden: you do not own this auction", 403);
        }
        if (auction.status !== "DRAFT") {
            throw new AppError("Only unpublished (DRAFT) auctions can be updated", 409);
        }

        const nextStart = req.body.start_time ?? auction.start_time;
        const nextEnd = req.body.end_time ?? auction.end_time;
        await validateScheduleRules(nextStart, nextEnd);

        const nextBase = req.body.base_price ?? Number(auction.base_price);
        const nextBuyNowEnabled = req.body.buy_now_enabled ?? auction.buy_now_enabled;
        const nextBuyNowPrice =
            req.body.buy_now_price !== undefined ? req.body.buy_now_price : Number(auction.buy_now_price);
        if (nextBuyNowEnabled && (!nextBuyNowPrice || nextBuyNowPrice < nextBase)) {
            throw new AppError("buy_now_price must be at least base_price when Buy Now is enabled", 400);
        }

        const updated = await auctionRepository.updateAuction(auction.auction_id, req.body);
        return res.status(200).json({
            success: true,
            message: "Auction updated",
            data: updated,
        });
    } catch (error) {
        return next(error);
    }
};

export const publishAuction = async (req, res, next) => {
    try {
        const auction = await auctionRepository.findById(req.params.id);
        if (!auction) {
            throw new AppError("Auction not found", 404);
        }
        if (String(auction.seller_id) !== String(req.user.user_id)) {
            throw new AppError("Forbidden: you do not own this auction", 403);
        }
        if (auction.status !== "DRAFT") {
            throw new AppError("Only DRAFT auctions can be published", 409);
        }
        if (!auction.product_listed || auction.product_status !== "APPROVED") {
            throw new AppError("Product must be approved and listed to publish an auction", 409);
        }
        if (auction.reauction_allowed_at && new Date(auction.reauction_allowed_at) > new Date()) {
            throw new AppError("Product is under 24-hour reauction cooldown", 409);
        }
        if (new Date(auction.end_time) <= new Date()) {
            throw new AppError("Auction end_time must be in the future before publishing", 400);
        }

        const nextStatus = new Date(auction.start_time) <= new Date() ? "LIVE" : "UPCOMING";
        await pool.query(
            "UPDATE auctions SET status = $1, updated_at = NOW() WHERE auction_id = $2",
            [nextStatus, auction.auction_id]
        );

        const updated = await auctionRepository.findById(auction.auction_id);

        recordAudit({
            actorId: req.user.user_id,
            actorName: req.user.username,
            actorRole: req.user.role,
            action: "PUBLISH_AUCTION",
            entityType: "AUCTION",
            entityId: auction.auction_id,
            details: { status: nextStatus },
        });

        if (nextStatus === "LIVE") {
            const io = req.app.get("io");
            io?.to(`auction:${auction.auction_id}`).emit("auction:started", {
                auction_id: auction.auction_id,
            });
            if (updated.auction_type === "Open-bid" && updated.proxy_bidding_enabled) {
                scheduleProxyBidding(auction.auction_id, io);
            }
        }

        return res.status(200).json({
            success: true,
            message: `Auction published (${nextStatus})`,
            data: updated,
        });
    } catch (error) {
        return next(error);
    }
};

async function cancelAndRefundAuctionTx(auctionId, reason, io) {
    const client = await pool.connect();
    try {
        await client.query("BEGIN");
        const aucRes = await client.query(
            `SELECT a.*, p.user_id AS seller_id, p.title AS product_title
             FROM auctions a
             JOIN products p ON p.product_id = a.product_id
             WHERE a.auction_id = $1 AND a.deleted_at IS NULL
             FOR UPDATE OF a`,
            [auctionId]
        );
        const auction = aucRes.rows[0];
        if (!auction) {
            await client.query("ROLLBACK");
            return null;
        }

        await client.query(
            `UPDATE auctions
             SET status = 'CANCELLED', cancellation_reason = $1, updated_at = NOW()
             WHERE auction_id = $2`,
            [reason, auctionId]
        );

        const participants = await client.query(
            "SELECT * FROM participants WHERE auction_id = $1 AND status <> 'CANCELLED' FOR UPDATE",
            [auctionId]
        );
        for (const p of participants.rows) {
            await client.query(
                "UPDATE participants SET status = 'CANCELLED', payment_status = 'REFUNDED', updated_at = NOW() WHERE participant_id = $1",
                [p.participant_id]
            );
            const totalRefund = roundCurrency(Number(p.deposit_amount) + Number(p.entry_fee_amount));
            if (totalRefund > 0 && ["HELD", "PAID"].includes(p.payment_status)) {
                await client.query(
                    `INSERT INTO transactions (user_id, auction_id, transaction_type, amount, payment_method, status, completed_at)
                     VALUES ($1, $2, 'REFUND', $3, 'ESCROW_REFUND', 'SUCCESS', NOW())`,
                    [p.user_id, auctionId, totalRefund]
                );
                await createNotification(
                    p.user_id,
                    `Auction #${auctionId} Cancelled — Refund Issued`,
                    `Auction "${auction.product_title}" was cancelled (${reason}). Refund of ${totalRefund} has been processed.`,
                    { client, io }
                );
            }
        }

        await client.query("COMMIT");

        if (io) {
            io.to(`auction:${auctionId}`).emit("auction:cancelled", {
                auction_id: auctionId,
                reason,
            });
        }
        return auction;
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
}

export const cancelAuction = async (req, res, next) => {
    try {
        await syncAuctionStatuses(req.app.get("io"));

        const auction = await auctionRepository.findById(req.params.id);
        if (!auction) {
            throw new AppError("Auction not found", 404);
        }
        if (String(auction.seller_id) !== String(req.user.user_id)) {
            throw new AppError("Forbidden: you do not own this auction", 403);
        }
        if (!["DRAFT", "UPCOMING"].includes(auction.status)) {
            throw new AppError("Seller cannot cancel an auction after it has started", 409);
        }

        const psRes = await pool.query(
            "SELECT reauction_limit_hours FROM platform_settings WHERE id = 1 LIMIT 1"
        );
        const cooldownHours = Number(psRes.rows[0]?.reauction_limit_hours ?? 24);

        await cancelAndRefundAuctionTx(
            auction.auction_id,
            req.body.cancellation_reason,
            req.app.get("io")
        );

        // Enforce 24-hour reauction cooldown on cancelled upcoming auction
        if (auction.status === "UPCOMING") {
            await pool.query(
                `UPDATE products
                 SET reauction_allowed_at = NOW() + ($1 || ' hours')::interval, updated_at = NOW()
                 WHERE product_id = $2`,
                [String(cooldownHours), auction.product_id]
            );
        }

        recordAudit({
            actorId: req.user.user_id,
            actorName: req.user.username,
            actorRole: req.user.role,
            action: "CANCEL_AUCTION",
            entityType: "AUCTION",
            entityId: auction.auction_id,
            details: { reason: req.body.cancellation_reason },
        });

        const updated = await auctionRepository.findById(auction.auction_id);
        return res.status(200).json({
            success: true,
            message: "Auction cancelled and participants refunded",
            data: updated,
        });
    } catch (error) {
        return next(error);
    }
};

export const reauction = async (req, res, next) => {
    const client = await pool.connect();
    try {
        await syncAuctionStatuses(req.app.get("io"));

        const prev = await auctionRepository.findById(req.params.id);
        if (!prev) {
            throw new AppError("Auction not found", 404);
        }
        if (String(prev.seller_id) !== String(req.user.user_id)) {
            throw new AppError("Forbidden: you do not own this auction", 403);
        }
        if (!["CANCELLED", "COMPLETED"].includes(prev.status)) {
            throw new AppError("Only cancelled or completed unsold auctions can be reauctioned", 409);
        }
        if (prev.status === "COMPLETED") {
            const result = await auctionRepository.findResultByAuctionId(prev.auction_id);
            if (result && result.result_status === "SOLD") {
                throw new AppError("Sold auctions cannot be reauctioned", 409);
            }
        }
        if (prev.reauction_allowed_at && new Date(prev.reauction_allowed_at) > new Date()) {
            throw new AppError(
                `Reauction cooldown active until ${new Date(prev.reauction_allowed_at).toISOString()}`,
                409
            );
        }

        await validateScheduleRules(req.body.start_time, req.body.end_time);

        await client.query("BEGIN");
        await lockAndValidateProductForAuctionTx(
            client,
            prev.product_id,
            req.user.user_id,
            { mode: "reauction", expectedLatestAuctionId: prev.auction_id }
        );

        const nextBase = req.body.base_price ?? Number(prev.base_price);
        const created = await auctionRepository.createAuction({
            product_id: prev.product_id,
            auction_type: prev.auction_type,
            base_price: nextBase,
            minimum_bid_increment: Number(prev.minimum_bid_increment),
            maximum_bid_limit: prev.maximum_bid_limit ? Number(prev.maximum_bid_limit) : null,
            start_time: req.body.start_time,
            end_time: req.body.end_time,
            proxy_bidding_enabled: prev.proxy_bidding_enabled,
            buy_now_enabled: prev.buy_now_enabled,
            buy_now_price: prev.buy_now_price ? Number(prev.buy_now_price) : null,
            anti_sniping_enabled: prev.anti_sniping_enabled,
            anti_sniping_seconds: prev.anti_sniping_seconds,
            extending_seconds: prev.extending_seconds,
            security_deposit_percentage: Number(prev.security_deposit_percentage),
            entry_fee: Number(prev.entry_fee),
            price_reduction_enabled: prev.price_reduction_enabled,
            price_reduction_percentage: prev.price_reduction_percentage ? Number(prev.price_reduction_percentage) : null,
            payment_deadline_hours: prev.payment_deadline_hours,
        }, client);
        await client.query("COMMIT");

        return res.status(201).json({
            success: true,
            message: "Reauction draft created",
            data: created,
        });
    } catch (error) {
        await client.query("ROLLBACK").catch(() => {});
        if (error?.code === "23505" && error?.constraint === "idx_auctions_one_open_per_product") {
            return next(new AppError("An open auction already exists for this product", 409));
        }
        return next(error);
    } finally {
        client.release();
    }
};

export const getAuctionResult = async (req, res, next) => {
    try {
        await syncAuctionStatuses(req.app.get("io"));

        const auction = await auctionRepository.findById(req.params.id);
        if (!auction) {
            throw new AppError("Auction not found", 404);
        }
        const result = await auctionRepository.findResultByAuctionId(auction.auction_id);
        if (!result) {
            throw new AppError("Auction result not available yet", 404);
        }

        const isAdmin = req.user?.role === "ADMIN";
        const isOwner = req.user && String(auction.seller_id) === String(req.user.user_id);
        const isWinner = req.user && result.winner_user_id && String(result.winner_user_id) === String(req.user.user_id);

        return res.status(200).json({
            success: true,
            data: {
                result_id: result.result_id,
                auction_id: result.auction_id,
                result_status: result.result_status,
                sale_method: result.sale_method,
                sale_price: result.sale_price,
                created_at: result.created_at,
                ...(isAdmin || isOwner || isWinner
                    ? {
                          winner_user_id: result.winner_user_id,
                          winner_username: result.winner_username,
                          payment_status: result.payment_status,
                          payment_deadline: result.payment_deadline,
                      }
                    : {}),
            },
        });
    } catch (error) {
        return next(error);
    }
};

export const adminListAuctions = async (req, res, next) => {
    try {
        await syncAuctionStatuses(req.app.get("io"));

        const status = typeof req.query.status === "string" ? req.query.status.trim().toUpperCase() : undefined;
        const search = typeof req.query.search === "string" ? req.query.search.trim() : undefined;
        const page = Math.max(1, Number.parseInt(String(req.query.page || "1"), 10) || 1);
        const limit = Math.min(100, Math.max(1, Number.parseInt(String(req.query.limit || "20"), 10) || 20));

        const data = await auctionRepository.findAllAdmin({
            status: status || undefined,
            search: search || undefined,
            page,
            limit,
        });

        return res.status(200).json({ success: true, data });
    } catch (error) {
        return next(error);
    }
};

export const adminUnlistAuction = async (req, res, next) => {
    try {
        const auction = await auctionRepository.findById(req.params.id);
        if (!auction) {
            throw new AppError("Auction not found", 404);
        }
        if (auction.status === "COMPLETED" || auction.status === "CANCELLED") {
            throw new AppError(`Auction is already ${auction.status}`, 409);
        }

        await cancelAndRefundAuctionTx(
            auction.auction_id,
            `Unlisted by Admin: ${req.body.reason}`,
            req.app.get("io")
        );

        await pool.query(
            "UPDATE products SET listed = FALSE, remarks = $1, updated_at = NOW() WHERE product_id = $2",
            [req.body.reason, auction.product_id]
        );

        await createNotification(
            auction.seller_id,
            `Auction #${auction.auction_id} Unlisted by Admin`,
            `Your auction for "${auction.title}" was unlisted: ${req.body.reason}`,
            { io: req.app.get("io") }
        );

        recordAudit({
            actorId: req.user.user_id,
            actorName: req.user.username,
            actorRole: "ADMIN",
            action: "UNLIST_AUCTION",
            entityType: "AUCTION",
            entityId: auction.auction_id,
            details: { reason: req.body.reason },
        });

        const updated = await auctionRepository.findById(auction.auction_id);
        return res.status(200).json({
            success: true,
            message: "Auction unlisted and participants refunded",
            data: updated,
        });
    } catch (error) {
        return next(error);
    }
};

// ==================== Auction Participation ====================

export const joinAuction = async (req, res, next) => {
    const client = await pool.connect();
    try {
        await syncAuctionStatuses(req.app.get("io"));

        await client.query("BEGIN");
        const aucRes = await client.query(
            `SELECT a.*, p.user_id AS seller_id, p.title AS product_title
             FROM auctions a
             JOIN products p ON p.product_id = a.product_id
             WHERE a.auction_id = $1 AND a.deleted_at IS NULL
             FOR UPDATE OF a`,
            [req.params.id]
        );
        const auction = aucRes.rows[0];
        if (!auction) {
            throw new AppError("Auction not found", 404);
        }
        if (String(auction.seller_id) === String(req.user.user_id)) {
            throw new AppError("Seller cannot join their own auction", 403);
        }
        if (auction.status !== "UPCOMING") {
            throw new AppError("New participants cannot join after the auction starts", 409);
        }

        const addrCheck = await client.query(
            "SELECT address_id FROM addresses WHERE user_id = $1 LIMIT 1",
            [req.user.user_id]
        );
        if (!addrCheck.rows[0]) {
            throw new AppError("Please add a delivery address before joining an auction", 400);
        }

        const existingPart = await client.query(
            "SELECT * FROM participants WHERE user_id = $1 AND auction_id = $2 LIMIT 1",
            [req.user.user_id, auction.auction_id]
        );
        if (existingPart.rows[0]) {
            throw new AppError("You have already joined this auction", 409);
        }

        if (req.body.proxy_bidding_enabled && !auction.proxy_bidding_enabled) {
            throw new AppError("Proxy bidding is not enabled for this auction", 400);
        }

        const depositAmount = roundCurrency(
            (Number(auction.base_price) * Number(auction.security_deposit_percentage)) / 100
        );
        const entryFeeAmount = roundCurrency(Number(auction.entry_fee || 0));
        const totalDue = roundCurrency(depositAmount + entryFeeAmount);

        const immediateConfirm = totalDue === 0 || req.body.confirm_payment === true;
        const partStatus = immediateConfirm ? "ACTIVE" : "PENDING";
        const payStatus =
            totalDue === 0
                ? "N/A"
                : immediateConfirm
                    ? "HELD"
                    : "PENDING";

        const partRes = await client.query(
            `
            INSERT INTO participants (
                user_id, auction_id, deposit_amount, entry_fee_amount,
                payment_status, max_proxy_bid_price, proxy_bidding_enabled, status
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
            RETURNING *
            `,
            [
                req.user.user_id,
                auction.auction_id,
                depositAmount,
                entryFeeAmount,
                payStatus,
                req.body.proxy_bidding_enabled ? req.body.max_proxy_bid_price : null,
                Boolean(req.body.proxy_bidding_enabled),
                partStatus,
            ]
        );
        const participant = partRes.rows[0];

        const txns = [];
        const txnStatus = immediateConfirm ? "SUCCESS" : "PENDING";
        const method = req.body.payment_method || "ONLINE";

        if (depositAmount > 0) {
            const depTxn = await client.query(
                `INSERT INTO transactions (user_id, auction_id, transaction_type, amount, payment_method, status, completed_at)
                 VALUES ($1, $2, 'SECURITY_DEPOSIT', $3, $4, $5, $6)
                 RETURNING *`,
                [
                    req.user.user_id,
                    auction.auction_id,
                    depositAmount,
                    method,
                    txnStatus,
                    immediateConfirm ? new Date() : null,
                ]
            );
            txns.push(depTxn.rows[0]);
        }
        if (entryFeeAmount > 0) {
            const feeTxn = await client.query(
                `INSERT INTO transactions (user_id, auction_id, transaction_type, amount, payment_method, status, completed_at)
                 VALUES ($1, $2, 'ENTRY_FEE', $3, $4, $5, $6)
                 RETURNING *`,
                [
                    req.user.user_id,
                    auction.auction_id,
                    entryFeeAmount,
                    method,
                    txnStatus,
                    immediateConfirm ? new Date() : null,
                ]
            );
            txns.push(feeTxn.rows[0]);
        }

        if (immediateConfirm) {
            await createNotification(
                req.user.user_id,
                `Participation Confirmed — Auction #${auction.auction_id}`,
                `Your registration for "${auction.product_title}" is confirmed.`,
                { client, io: req.app.get("io") }
            );
        }

        await client.query("COMMIT");

        return res.status(201).json({
            success: true,
            message: immediateConfirm
                ? "Participation confirmed"
                : "Participation initiated; complete payment to confirm",
            data: {
                participant,
                total_due: totalDue,
                transactions: txns,
            },
        });
    } catch (error) {
        await client.query("ROLLBACK");
        return next(error);
    } finally {
        client.release();
    }
};

export const getMyParticipations = async (req, res, next) => {
    try {
        await syncAuctionStatuses(req.app.get("io"));
        const items = await auctionRepository.findParticipationsByUserId(req.user.user_id);
        return res.status(200).json({ success: true, data: items });
    } catch (error) {
        return next(error);
    }
};

export const getParticipationById = async (req, res, next) => {
    try {
        const part = await auctionRepository.findParticipantById(req.params.id);
        if (!part) {
            throw new AppError("Participation not found", 404);
        }
        const isAdmin = req.user.role === "ADMIN";
        const isOwner = String(part.user_id) === String(req.user.user_id);
        if (!isAdmin && !isOwner) {
            throw new AppError("Forbidden", 403);
        }
        return res.status(200).json({ success: true, data: part });
    } catch (error) {
        return next(error);
    }
};

export const getAuctionParticipants = async (req, res, next) => {
    try {
        const auction = await auctionRepository.findById(req.params.id);
        if (!auction) {
            throw new AppError("Auction not found", 404);
        }
        const isAdmin = req.user.role === "ADMIN";
        const isOwner = String(auction.seller_id) === String(req.user.user_id);
        if (!isAdmin && !isOwner) {
            throw new AppError("Forbidden", 403);
        }

        const rows = await auctionRepository.findParticipantsByAuctionId(auction.auction_id);
        const sanitized = rows.map((r) =>
            isAdmin
                ? r
                : {
                      participant_id: r.participant_id,
                      username: r.username,
                      status: r.status,
                      payment_status: r.payment_status,
                      joined_at: r.created_at,
                  }
        );

        return res.status(200).json({ success: true, data: sanitized });
    } catch (error) {
        return next(error);
    }
};

export const updateProxyBidConfig = async (req, res, next) => {
    const client = await pool.connect();
    let committed = false;
    try {
        const io = req.app.get("io");
        await syncAuctionStatuses(io);

        await client.query("BEGIN");
        const partRes = await client.query(
            `SELECT part.*,
                    a.status AS auction_status,
                    a.auction_type,
                    a.end_time,
                    a.proxy_bidding_enabled AS auction_proxy_enabled,
                    a.maximum_bid_limit
             FROM participants part
             JOIN auctions a ON a.auction_id = part.auction_id
             WHERE part.participant_id = $1
             FOR UPDATE OF a, part`,
            [req.params.id]
        );
        const row = partRes.rows[0];
        if (!row) {
            throw new AppError("Participation not found", 404);
        }
        if (String(row.user_id) !== String(req.user.user_id)) {
            throw new AppError("Forbidden: not your participation", 403);
        }
        if (row.status !== "ACTIVE") {
            throw new AppError("Participation must be active to configure proxy bidding", 409);
        }
        if (!["UPCOMING", "LIVE"].includes(row.auction_status) || new Date(row.end_time) <= new Date()) {
            throw new AppError("Proxy bidding cannot be configured after the auction has ended", 409);
        }
        if (!row.auction_proxy_enabled && req.body.proxy_bidding_enabled) {
            throw new AppError("Proxy bidding is not enabled for this auction", 400);
        }
        if (row.auction_type !== "Open-bid" && req.body.proxy_bidding_enabled) {
            throw new AppError("Proxy bidding is only supported for Open-bid auctions", 400);
        }
        if (row.maximum_bid_limit && req.body.max_proxy_bid_price && req.body.max_proxy_bid_price > Number(row.maximum_bid_limit)) {
            throw new AppError(`max_proxy_bid_price cannot exceed ${row.maximum_bid_limit}`, 400);
        }

        const updRes = await client.query(
            `UPDATE participants
             SET proxy_bidding_enabled = $1,
                 max_proxy_bid_price = $2,
                 updated_at = NOW()
             WHERE participant_id = $3
             RETURNING *`,
            [
                req.body.proxy_bidding_enabled,
                req.body.proxy_bidding_enabled ? req.body.max_proxy_bid_price : null,
                req.params.id,
            ]
        );

        await client.query("COMMIT");
        committed = true;

        if (
            req.body.proxy_bidding_enabled &&
            updRes.rows[0]?.status === "ACTIVE" &&
            row.auction_status === "LIVE"
        ) {
            scheduleProxyBidding(row.auction_id, io);
        }

        return res.status(200).json({
            success: true,
            message: "Proxy bidding settings updated",
            data: updRes.rows[0],
        });
    } catch (error) {
        if (!committed) {
            await client.query("ROLLBACK");
        }
        return next(error);
    } finally {
        client.release();
    }
};

// ==================== Bidding & Buy Now ====================

export const placeBid = async (req, res, next) => {
    const client = await pool.connect();
    const io = req.app.get("io");
    let committed = false;
    try {
        await syncAuctionStatuses(io);

        await client.query("BEGIN");
        const aucRes = await client.query(
            `SELECT a.*, p.user_id AS seller_id
             FROM auctions a
             JOIN products p ON p.product_id = a.product_id
             WHERE a.auction_id = $1 AND a.deleted_at IS NULL
             FOR UPDATE OF a`,
            [req.params.id]
        );
        let auction = aucRes.rows[0];
        if (!auction) {
            throw new AppError("Auction not found", 404);
        }
        if (String(auction.seller_id) === String(req.user.user_id)) {
            throw new AppError("Seller cannot bid on their own auction", 403);
        }
        if (auction.status !== "LIVE") {
            throw new AppError(`Bidding is closed (auction status: ${auction.status})`, 409);
        }
        if (new Date(auction.end_time) <= new Date()) {
            const closeEvents = [];
            await finalizeAuctionTx(client, auction.auction_id, { io, pendingEvents: closeEvents });
            await client.query("COMMIT");
            committed = true;
            flushSocketEvents(io, closeEvents);
            throw new AppError("Auction has already ended", 409);
        }

        const partRes = await client.query(
            "SELECT * FROM participants WHERE user_id = $1 AND auction_id = $2 FOR UPDATE",
            [req.user.user_id, auction.auction_id]
        );
        const participant = partRes.rows[0];
        if (!participant || participant.status !== "ACTIVE") {
            throw new AppError("Confirmed participation is required before placing bids", 403);
        }

        const bidAmount = Number(req.body.bid_amount);
        if (bidAmount < Number(auction.base_price)) {
            throw new AppError(`Bid must be at least ${auction.base_price}`, 400);
        }
        if (auction.maximum_bid_limit && bidAmount > Number(auction.maximum_bid_limit)) {
            throw new AppError(`Bid cannot exceed maximum limit of ${auction.maximum_bid_limit}`, 400);
        }

        const highRes = await client.query(
            `SELECT b.*, p.user_id AS bidder_user_id
             FROM bids b
             JOIN participants p ON p.participant_id = b.participant_id
             WHERE b.auction_id = $1
             ORDER BY b.bid_amount DESC, b.bid_time ASC
             LIMIT 1`,
            [auction.auction_id]
        );
        const currentHigh = highRes.rows[0];

        if (auction.auction_type === "Open-bid") {
            if (currentHigh) {
                if (String(currentHigh.participant_id) === String(participant.participant_id)) {
                    throw new AppError("You are already the highest bidder", 409);
                }
                const minRequired = roundCurrency(
                    Number(currentHigh.bid_amount) + Number(auction.minimum_bid_increment || 0)
                );
                if (bidAmount < minRequired || bidAmount <= Number(currentHigh.bid_amount)) {
                    throw new AppError(`Bid must be at least ${Math.max(minRequired, Number(currentHigh.bid_amount) + 0.01)}`, 400);
                }
            }
        } else {
            // Sealed-bid auctions: 1 bid per participant
            const existingBid = await client.query(
                "SELECT bid_id FROM bids WHERE auction_id = $1 AND participant_id = $2 LIMIT 1",
                [auction.auction_id, participant.participant_id]
            );
            if (existingBid.rows[0]) {
                throw new AppError("Only one sealed bid is allowed per participant", 409);
            }
        }

        const bidInsert = await client.query(
            `INSERT INTO bids (auction_id, participant_id, bid_amount, bid_type)
             VALUES ($1, $2, $3, 'MANUAL')
             RETURNING *`,
            [auction.auction_id, participant.participant_id, bidAmount]
        );
        const newBid = bidInsert.rows[0];

        const pendingEvents = [];
        auction = await applyAntiSnipingTx(client, auction, io, pendingEvents);

        if (auction.auction_type === "Open-bid") {
            pendingEvents.push({
                room: `auction:${auction.auction_id}`,
                event: "bid:placed",
                payload: {
                    auction_id: auction.auction_id,
                    bid_id: newBid.bid_id,
                    participant_id: newBid.participant_id,
                    user_id: req.user.user_id,
                    bidder_username: req.user.username,
                    bid_amount: Number(newBid.bid_amount),
                    bid_type: newBid.bid_type,
                    bid_time: newBid.bid_time,
                },
            });
            if (currentHigh) {
                pendingEvents.push({
                    room: `user:${currentHigh.bidder_user_id}`,
                    event: "bid:outbid",
                    payload: {
                        auction_id: auction.auction_id,
                        new_highest_bid: Number(newBid.bid_amount),
                    },
                });
            }
        }

        await client.query("COMMIT");
        committed = true;

        flushSocketEvents(io, pendingEvents);

        if (auction.auction_type === "Open-bid" && auction.proxy_bidding_enabled) {
            scheduleProxyBidding(auction.auction_id, io);
        }

        return res.status(201).json({
            success: true,
            message: "Bid placed successfully",
            data: {
                ...newBid,
                user_id: req.user.user_id,
                bidder_username: req.user.username,
            },
        });
    } catch (error) {
        if (!committed) {
            await client.query("ROLLBACK");
        }
        return next(error);
    } finally {
        client.release();
    }
};

export const getAuctionBids = async (req, res, next) => {
    try {
        await syncAuctionStatuses(req.app.get("io"));

        const auction = await auctionRepository.findById(req.params.id);
        if (!auction) {
            throw new AppError("Auction not found", 404);
        }

        const isAdmin = req.user.role === "ADMIN";
        const isOwner = String(auction.seller_id) === String(req.user.user_id);
        const participant = await auctionRepository.findParticipantByUserAndAuction(
            req.user.user_id,
            auction.auction_id
        );

        if (!isAdmin && !isOwner && !participant) {
            throw new AppError("Forbidden: only participants, auction owner, or admin can view bid history", 403);
        }

        const isSealedActive =
            auction.auction_type !== "Open-bid" && auction.status !== "COMPLETED";
        if (isSealedActive && !isAdmin) {
            // In sealed auctions, participants can only see their own bid before completion; owner cannot peek
            const bids = participant
                ? await auctionRepository.findBidsByAuctionId(auction.auction_id, {
                      onlyParticipantId: participant.participant_id,
                  })
                : [];
            return res.status(200).json({ success: true, data: bids });
        }

        const bids = await auctionRepository.findBidsByAuctionId(auction.auction_id);
        return res.status(200).json({ success: true, data: bids });
    } catch (error) {
        return next(error);
    }
};

export const getHighestBid = async (req, res, next) => {
    try {
        await syncAuctionStatuses(req.app.get("io"));

        const auction = await auctionRepository.findById(req.params.id);
        if (!auction) {
            throw new AppError("Auction not found", 404);
        }

        const isPubliclyVisible = ["UPCOMING", "LIVE", "COMPLETED"].includes(auction.status);
        const isAdminOrOwner =
            req.user &&
            (req.user.role === "ADMIN" || String(auction.seller_id) === String(req.user.user_id));

        if (!isPubliclyVisible && !isAdminOrOwner) {
            throw new AppError("Auction not found", 404);
        }

        if (auction.auction_type !== "Open-bid" && auction.status !== "COMPLETED") {
            return res.status(200).json({
                success: true,
                data: {
                    auction_id: auction.auction_id,
                    hidden: true,
                    message: "Highest bid is hidden for sealed auctions until completion",
                },
            });
        }

        return res.status(200).json({
            success: true,
            data: {
                auction_id: auction.auction_id,
                hidden: false,
                base_price: auction.base_price,
                highest_bid: auction.highest_bid,
                bid_count: auction.bid_count,
            },
        });
    } catch (error) {
        return next(error);
    }
};

export const getMyBids = async (req, res, next) => {
    try {
        const bids = await auctionRepository.findBidsByUserId(req.user.user_id);
        return res.status(200).json({ success: true, data: bids });
    } catch (error) {
        return next(error);
    }
};

export const buyNow = async (req, res, next) => {
    const client = await pool.connect();
    const io = req.app.get("io");
    try {
        await syncAuctionStatuses(io);

        await client.query("BEGIN");
        const aucRes = await client.query(
            `SELECT a.*, p.user_id AS seller_id
             FROM auctions a
             JOIN products p ON p.product_id = a.product_id
             WHERE a.auction_id = $1 AND a.deleted_at IS NULL
             FOR UPDATE OF a`,
            [req.params.id]
        );
        const auction = aucRes.rows[0];
        if (!auction) {
            throw new AppError("Auction not found", 404);
        }
        if (String(auction.seller_id) === String(req.user.user_id)) {
            throw new AppError("Seller cannot purchase their own item", 403);
        }
        if (auction.status !== "LIVE") {
            throw new AppError(`Buy Now is unavailable (auction status: ${auction.status})`, 409);
        }
        if (!auction.buy_now_enabled || !auction.buy_now_price) {
            throw new AppError("Buy Now is not enabled for this auction", 400);
        }

        const partRes = await client.query(
            "SELECT * FROM participants WHERE user_id = $1 AND auction_id = $2 FOR UPDATE",
            [req.user.user_id, auction.auction_id]
        );
        const participant = partRes.rows[0];
        if (!participant || participant.status !== "ACTIVE") {
            throw new AppError("Confirmed participation is required to purchase via Buy Now", 403);
        }

        const buyPrice = Number(auction.buy_now_price);
        const bidRes = await client.query(
            `INSERT INTO bids (auction_id, participant_id, bid_amount, bid_type)
             VALUES ($1, $2, $3, 'MANUAL')
             RETURNING *`,
            [auction.auction_id, participant.participant_id, buyPrice]
        );

        const pendingEvents = [];
        const result = await finalizeAuctionTx(client, auction.auction_id, {
            io,
            buyNowBid: {
                participant_id: participant.participant_id,
                bid_id: bidRes.rows[0].bid_id,
                amount: buyPrice,
            },
            pendingEvents,
        });

        await client.query("COMMIT");
        flushSocketEvents(io, pendingEvents);

        return res.status(200).json({
            success: true,
            message: "Purchased via Buy Now",
            data: result,
        });
    } catch (error) {
        await client.query("ROLLBACK");
        return next(error);
    } finally {
        client.release();
    }
};
