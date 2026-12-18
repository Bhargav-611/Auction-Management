import crypto from "node:crypto";
import * as productRepository from "../repositories/product.repository.js";
import * as categoryRepository from "../repositories/category.repository.js";
import * as expertRepository from "../repositories/expert.repository.js";
import { createNotification } from "../utils/notifications.js";
import { recordAudit } from "../utils/auditLogger.js";
import { ensureSmtpConfigured, sendExpertVerificationEmail } from "../utils/mailer.js";
import AppError from "../utils/AppError.js";

export const createProduct = async (req, res, next) => {
    try {
        const category = await categoryRepository.findById(req.body.category_id);
        if (!category || !category.is_active) {
            throw new AppError("Selected category is not active or does not exist", 400);
        }

        const product = await productRepository.createProductTx(req.user.user_id, req.body);

        recordAudit({
            actorId: req.user.user_id,
            actorName: req.user.username,
            actorRole: req.user.role,
            action: "CREATE_PRODUCT",
            entityType: "PRODUCT",
            entityId: product.product_id,
        });

        return res.status(201).json({
            success: true,
            message: "Product added successfully",
            data: product,
        });
    } catch (error) {
        return next(error);
    }
};

export const getMyProducts = async (req, res, next) => {
    try {
        const status = typeof req.query.status === "string" ? req.query.status.trim().toUpperCase() : undefined;
        const search = typeof req.query.search === "string" ? req.query.search.trim() : undefined;

        const products = await productRepository.findByUserId(req.user.user_id, {
            status: status || undefined,
            search: search || undefined,
        });

        return res.status(200).json({
            success: true,
            data: products,
        });
    } catch (error) {
        return next(error);
    }
};

export const getProductById = async (req, res, next) => {
    try {
        const product = await productRepository.findById(req.params.id);
        if (!product) {
            throw new AppError("Product not found", 404);
        }

        const isAdmin = req.user.role === "ADMIN";
        const isOwner = String(product.user_id) === String(req.user.user_id);
        if (!isAdmin && !isOwner) {
            throw new AppError("Forbidden: you do not have access to this product", 403);
        }

        const [documents, verification_requests] = await Promise.all([
            productRepository.findProductDocuments(product.product_id),
            productRepository.findVerificationRequestsByProduct(product.product_id),
        ]);

        return res.status(200).json({
            success: true,
            data: {
                ...product,
                documents,
                verification_requests,
            },
        });
    } catch (error) {
        return next(error);
    }
};

export const updateProduct = async (req, res, next) => {
    try {
        const product = await productRepository.findById(req.params.id);
        if (!product) {
            throw new AppError("Product not found", 404);
        }
        if (String(product.user_id) !== String(req.user.user_id)) {
            throw new AppError("Forbidden: you do not own this product", 403);
        }
        if (!["DRAFT", "REJECTED"].includes(product.status)) {
            throw new AppError(
                `Product cannot be edited while status is ${product.status}`,
                409
            );
        }

        if (req.body.category_id) {
            const category = await categoryRepository.findById(req.body.category_id);
            if (!category || !category.is_active) {
                throw new AppError("Selected category is not active or does not exist", 400);
            }
        }

        const updated = await productRepository.updateProduct(product.product_id, req.body);

        return res.status(200).json({
            success: true,
            message: "Product updated successfully",
            data: updated,
        });
    } catch (error) {
        return next(error);
    }
};

export const deleteProduct = async (req, res, next) => {
    try {
        const product = await productRepository.findById(req.params.id);
        if (!product) {
            throw new AppError("Product not found", 404);
        }
        if (String(product.user_id) !== String(req.user.user_id)) {
            throw new AppError("Forbidden: you do not own this product", 403);
        }

        const hasActive = await productRepository.hasActiveAuctionForProduct(product.product_id);
        if (hasActive) {
            throw new AppError("Cannot delete a product with an active or upcoming auction", 409);
        }

        await productRepository.softDeleteProduct(product.product_id);

        return res.status(200).json({
            success: true,
            message: "Product deleted successfully",
        });
    } catch (error) {
        return next(error);
    }
};

export const adminListProducts = async (req, res, next) => {
    try {
        const status = typeof req.query.status === "string" ? req.query.status.trim().toUpperCase() : undefined;
        const search = typeof req.query.search === "string" ? req.query.search.trim() : undefined;
        const categoryId = req.query.category_id ? Number(req.query.category_id) : undefined;
        let listed;
        if (req.query.listed === "true") listed = true;
        else if (req.query.listed === "false") listed = false;

        const page = Math.max(1, Number.parseInt(String(req.query.page || "1"), 10) || 1);
        const limit = Math.min(100, Math.max(1, Number.parseInt(String(req.query.limit || "20"), 10) || 20));

        const data = await productRepository.findAllAdmin({
            status: status || undefined,
            category_id: categoryId,
            listed,
            search: search || undefined,
            page,
            limit,
        });

        return res.status(200).json({
            success: true,
            data,
        });
    } catch (error) {
        return next(error);
    }
};

export const adminUnlistProduct = async (req, res, next) => {
    try {
        const updated = await productRepository.unlistProductTx(req.params.id, req.body.remarks);
        if (!updated) {
            throw new AppError("Product not found", 404);
        }

        await createNotification(
            updated.user_id,
            `Product #${updated.product_id} Unlisted by Admin`,
            `Your product "${updated.title}" was unlisted: ${req.body.remarks}`,
            { io: req.app.get("io") }
        );

        recordAudit({
            actorId: req.user.user_id,
            actorName: req.user.username,
            actorRole: "ADMIN",
            action: "UNLIST_PRODUCT",
            entityType: "PRODUCT",
            entityId: updated.product_id,
            details: { remarks: req.body.remarks },
        });

        return res.status(200).json({
            success: true,
            message: "Product unlisted successfully",
            data: updated,
        });
    } catch (error) {
        return next(error);
    }
};

// ==================== Product Verification & Expert Portal ====================

export const requestVerification = async (req, res, next) => {
    try {
        const product = await productRepository.findById(req.params.id);
        if (!product) {
            throw new AppError("Product not found", 404);
        }
        if (String(product.user_id) !== String(req.user.user_id)) {
            throw new AppError("Forbidden: you do not own this product", 403);
        }
        if (!["DRAFT", "REJECTED"].includes(product.status)) {
            throw new AppError(
                `Verification cannot be requested when product status is ${product.status}`,
                409
            );
        }
        if (product.status === "REJECTED") {
            if (Number(product.remaining_resubmissions) <= 0) {
                throw new AppError("Maximum product resubmission attempts exceeded", 403);
            }
            if (product.reauction_allowed_at && new Date(product.reauction_allowed_at) > new Date()) {
                throw new AppError("Product is currently in cooldown period before resubmission", 409);
            }
        }

        const expert = await expertRepository.findById(req.body.expert_id);
        if (!expert || !expert.is_available) {
            throw new AppError("Selected expert is not available", 400);
        }

        ensureSmtpConfigured();

        const previousStatus = product.status;
        const verificationToken = crypto.randomBytes(32).toString("hex");
        const tokenExpiresAt = new Date(Date.now() + 72 * 60 * 60 * 1000);

        const requestRow = await productRepository.createVerificationRequestTx({
            productId: product.product_id,
            expertId: expert.expert_id,
            verificationToken,
            tokenExpiresAt,
        });

        try {
            await sendExpertVerificationEmail({
                expertName: expert.name,
                expertEmail: expert.email,
                productTitle: product.title,
                verificationToken,
                expiresAt: tokenExpiresAt,
            });
        } catch (emailError) {
            try {
                await productRepository.rollbackVerificationRequestTx(
                    requestRow.product_request_id,
                    product.product_id,
                    previousStatus
                );
            } catch (rollbackError) {
                console.error(
                    "[Verification] Failed to rollback verification request after email failure:",
                    rollbackError
                );
            }
            throw emailError;
        }

        await createNotification(
            req.user.user_id,
            `Verification Requested — "${product.title}"`,
            `Verification link dispatched via email to expert ${expert.name} (${expert.email}).`,
            { io: req.app.get("io") }
        );

        recordAudit({
            actorId: req.user.user_id,
            actorName: req.user.username,
            actorRole: req.user.role,
            action: "REQUEST_PRODUCT_VERIFICATION",
            entityType: "PRODUCT_REQUEST",
            entityId: requestRow.product_request_id,
            details: { product_id: product.product_id, expert_id: expert.expert_id },
        });

        const { verification_token, ...safeRequest } = requestRow;
        void verification_token;

        return res.status(201).json({
            success: true,
            message: "Verification request created and email dispatched to expert",
            data: {
                ...safeRequest,
                expert_name: expert.name,
                expert_email: expert.email,
            },
        });
    } catch (error) {
        return next(error);
    }
};

export const getProductVerificationHistory = async (req, res, next) => {
    try {
        const product = await productRepository.findById(req.params.id);
        if (!product) {
            throw new AppError("Product not found", 404);
        }
        const isAdmin = req.user.role === "ADMIN";
        const isOwner = String(product.user_id) === String(req.user.user_id);
        if (!isAdmin && !isOwner) {
            throw new AppError("Forbidden", 403);
        }

        const history = await productRepository.findVerificationRequestsByProduct(product.product_id);
        return res.status(200).json({
            success: true,
            data: history,
        });
    } catch (error) {
        return next(error);
    }
};

export const getVerificationReportById = async (req, res, next) => {
    try {
        const report = await productRepository.findVerificationRequestById(req.params.id);
        if (!report) {
            throw new AppError("Verification request not found", 404);
        }

        const isAdmin = req.user.role === "ADMIN";
        const isOwner = String(report.seller_id) === String(req.user.user_id);
        if (!isAdmin && !isOwner) {
            throw new AppError("Forbidden", 403);
        }

        const { verification_token, ...safeReport } = report;
        void verification_token;

        return res.status(200).json({
            success: true,
            data: safeReport,
        });
    } catch (error) {
        return next(error);
    }
};

function assertValidExpertTokenRecord(record) {
    if (!record) {
        throw new AppError("Invalid verification token", 401);
    }
    if (record.token_used_at) {
        throw new AppError("Verification token has already been used", 409);
    }
    if (record.token_expires_at && new Date(record.token_expires_at) < new Date()) {
        throw new AppError("Verification token has expired", 401);
    }
}

export const expertAccessProduct = async (req, res, next) => {
    try {
        const record = await productRepository.findVerificationRequestByToken(req.body.token);
        assertValidExpertTokenRecord(record);

        const documents = await productRepository.findProductDocuments(record.product_id);

        return res.status(200).json({
            success: true,
            data: {
                product_request_id: record.product_request_id,
                expert_name: record.expert_name,
                token_expires_at: record.token_expires_at,
                product: {
                    product_id: record.product_id,
                    title: record.title,
                    category_name: record.category_name,
                    brand: record.brand,
                    serial_number: record.serial_number,
                    description: record.description,
                    condition: record.condition,
                    documents,
                },
            },
        });
    } catch (error) {
        return next(error);
    }
};

export const expertSubmitVerification = async (req, res, next) => {
    try {
        const record = await productRepository.findVerificationRequestByToken(req.body.token);
        assertValidExpertTokenRecord(record);

        const updated = await productRepository.submitExpertDecisionTx({
            productRequestId: record.product_request_id,
            productId: record.product_id,
            expertId: record.expert_id,
            decision: req.body.decision,
            estimatedMinPrice: req.body.estimated_min_price,
            estimatedMaxPrice: req.body.estimated_max_price,
            remarks: req.body.remarks,
            documents: req.body.documents || [],
        });

        await createNotification(
            record.seller_id,
            `Expert Verification ${req.body.decision} — "${record.title}"`,
            req.body.decision === "APPROVED"
                ? `Your product "${record.title}" was approved (Est. ${req.body.estimated_min_price}–${req.body.estimated_max_price}). You can now create and publish an auction.`
                : `Your product "${record.title}" was rejected by ${record.expert_name}: ${req.body.remarks}`,
            { io: req.app.get("io") }
        );

        recordAudit({
            actorName: record.expert_name || "Expert",
            actorRole: "EXPERT",
            action: `EXPERT_${req.body.decision}`,
            entityType: "PRODUCT_REQUEST",
            entityId: record.product_request_id,
            details: { product_id: record.product_id },
        });

        return res.status(200).json({
            success: true,
            message: `Product verification ${req.body.decision.toLowerCase()}`,
            data: updated,
        });
    } catch (error) {
        return next(error);
    }
};

export const adminListVerificationRequests = async (req, res, next) => {
    try {
        const decision = typeof req.query.decision === "string" ? req.query.decision.trim().toUpperCase() : undefined;
        const search = typeof req.query.search === "string" ? req.query.search.trim() : undefined;
        const page = Math.max(1, Number.parseInt(String(req.query.page || "1"), 10) || 1);
        const limit = Math.min(100, Math.max(1, Number.parseInt(String(req.query.limit || "20"), 10) || 20));

        const data = await productRepository.findAllVerificationRequestsAdmin({
            decision: decision || undefined,
            search: search || undefined,
            page,
            limit,
        });

        return res.status(200).json({
            success: true,
            data,
        });
    } catch (error) {
        return next(error);
    }
};
