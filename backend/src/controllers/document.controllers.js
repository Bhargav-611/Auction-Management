import fs from "node:fs";
import path from "node:path";
import * as documentRepository from "../repositories/document.repository.js";
import * as financeRepository from "../repositories/finance.repository.js";
import * as kycRepository from "../repositories/kyc.repository.js";
import { DOCUMENT_TYPE_MAP } from "../constants/documentTypes.js";
import { ENTITY_NAMES, uploadDocumentSchema } from "../validators/document.validator.js";
import { PRIVATE_UPLOADS_DIR } from "../middlewares/upload.middleware.js";
import {
    deleteCloudinaryAsset,
    getAuthorizedCloudinaryUrl,
    parseCloudinaryUrl,
    uploadBufferToCloudinary,
} from "../config/cloudinary.js";
import AppError from "../utils/AppError.js";

function formatDocumentMeta(doc) {
    const meta = DOCUMENT_TYPE_MAP[doc.document_type];
    const parsedCloud = parseCloudinaryUrl(doc.document_link);
    const isLegacyPrivate =
        typeof doc.document_link === "string" && doc.document_link.startsWith("private://");

    let storageType = "REFERENCE_LINK";
    if (parsedCloud) {
        storageType =
            parsedCloud.type === "private" || parsedCloud.type === "authenticated"
                ? "CLOUDINARY_PRIVATE"
                : "CLOUDINARY";
    } else if (isLegacyPrivate) {
        storageType = "PRIVATE_STORAGE";
    }

    return {
        document_id: doc.document_id,
        user_id: doc.user_id,
        expert_id: doc.expert_id,
        entity_id: doc.entity_id,
        entity_name: doc.entity_name,
        document_type: doc.document_type,
        document_label: meta ? meta.label : doc.document_type,
        document_link: doc.document_link,
        storage_type: storageType,
        access_url: `/api/v1/documents/${doc.document_id}`,
        created_at: doc.created_at,
        updated_at: doc.updated_at,
    };
}

async function assertEntityAccess(entityName, entityId, user) {
    const owners = await documentRepository.getEntityAuthorizedUserIds(entityName, entityId);
    if (owners === null) {
        throw new AppError(`${entityName} #${entityId} not found`, 404);
    }

    if (user.role === "ADMIN") {
        return;
    }

    const isAllowed = owners.some((id) => String(id) === String(user.user_id));
    if (!isAllowed) {
        throw new AppError(
            "Forbidden: you are not authorized to access documents for this resource",
            403
        );
    }
}

export const uploadDocument = async (req, res, next) => {
    let uploadedCloudinaryUrl = null;

    try {
        const parsed = uploadDocumentSchema.safeParse(req.body ?? {});
        if (!parsed.success) {
            return res.status(400).json({
                success: false,
                message: "Validation failed",
                errors: parsed.error.issues.map((issue) => ({
                    field: issue.path.join("."),
                    message: issue.message,
                })),
            });
        }

        const { entity_name, entity_id, document_type, document_link } = parsed.data;

        if (!req.file && !document_link) {
            throw new AppError("Either a file upload or document_link is required", 400);
        }

        await assertEntityAccess(entity_name, entity_id, req.user);

        if (entity_name === "KYC") {
            const kycRecord = await kycRepository.findById(entity_id);
            if (!kycRecord) {
                throw new AppError(`KYC #${entity_id} not found`, 404);
            }
            if (kycRecord.kyc_status === "PENDING" || kycRecord.kyc_status === "APPROVED") {
                throw new AppError(
                    "Documents cannot be uploaded while KYC is pending review or approved",
                    409
                );
            }

            if (document_type !== "OTHER") {
                const existingDoc = await documentRepository.findByEntityAndType(
                    entity_name,
                    entity_id,
                    document_type
                );
                if (existingDoc) {
                    if (kycRecord.kyc_status === "REJECTED") {
                        await documentRepository.softDeleteById(existingDoc.document_id);
                        await deleteCloudinaryAsset(existingDoc.document_link);
                    } else {
                        throw new AppError(
                            `A ${document_type} document has already been uploaded for this KYC`,
                            409
                        );
                    }
                }
            }
        }

        if (entity_name === "PRODUCT") {
            if (document_type === "EXPERT_VERIFICATION_REPORT") {
                throw new AppError(
                    "Only assigned third-party experts can submit an Expert Verification Report",
                    403
                );
            }
            if (!["PRODUCT_IMAGE", "PRODUCT_VIDEO"].includes(document_type)) {
                const existingDoc = await documentRepository.findByEntityAndType(
                    entity_name,
                    entity_id,
                    document_type
                );
                if (existingDoc) {
                    throw new AppError(
                        `A ${document_type} document has already been uploaded for this product`,
                        409
                    );
                }
            }
        }

        if (entity_name === "PRODUCT_REQUEST" && document_type !== "EXPERT_VERIFICATION_REPORT") {
            throw new AppError(
                "Experts can only upload EXPERT_VERIFICATION_REPORT documents",
                403
            );
        }

        if (entity_name === "ORDER") {
            const order = await financeRepository.findOrderById(entity_id);
            if (!order) {
                throw new AppError(`ORDER #${entity_id} not found`, 404);
            }
            if (req.user.role !== "ADMIN" && String(order.seller_id) !== String(req.user.user_id)) {
                throw new AppError(
                    "Only the seller can upload shipping documents for this order",
                    403
                );
            }
            if (!["DISPATCHED", "DELIVERED"].includes(order.order_status)) {
                throw new AppError(
                    "Order shipping documents can only be uploaded after the order is dispatched",
                    409
                );
            }
        }

        let resolvedLink = document_link;
        if (req.file) {
            const uploaded = await uploadBufferToCloudinary(req.file.buffer, {
                entityName: entity_name,
                mimetype: req.file.mimetype,
                originalname: req.file.originalname,
            });
            uploadedCloudinaryUrl = uploaded.secure_url;
            resolvedLink = uploaded.secure_url;
        }

        const created = await documentRepository.createDocument({
            user_id: req.user.user_id,
            expert_id: null,
            entity_id,
            entity_name,
            document_type,
            document_link: resolvedLink,
        });

        return res.status(201).json({
            success: true,
            message: "Document uploaded to Cloudinary and saved",
            data: formatDocumentMeta(created),
        });
    } catch (error) {
        if (uploadedCloudinaryUrl) {
            await deleteCloudinaryAsset(uploadedCloudinaryUrl);
        }
        return next(error);
    }
};

export const listEntityDocuments = async (req, res, next) => {
    try {
        const entityName = typeof req.query.entity_name === "string"
            ? req.query.entity_name.trim().toUpperCase()
            : "";
        const entityId = Number.parseInt(String(req.query.entity_id || ""), 10);

        if (!ENTITY_NAMES.includes(entityName)) {
            throw new AppError("Valid entity_name query parameter is required", 400);
        }
        if (!Number.isInteger(entityId) || entityId <= 0) {
            throw new AppError("Valid entity_id query parameter is required", 400);
        }

        await assertEntityAccess(entityName, entityId, req.user);

        const docs = await documentRepository.findByEntity(entityName, entityId);
        return res.status(200).json({
            success: true,
            data: docs.map(formatDocumentMeta),
        });
    } catch (error) {
        return next(error);
    }
};

export const accessDocument = async (req, res, next) => {
    try {
        const doc = await documentRepository.findById(req.params.id);
        if (!doc) {
            throw new AppError("Document not found", 404);
        }

        const isAdmin = req.user.role === "ADMIN";
        const isUploader = doc.user_id && String(doc.user_id) === String(req.user.user_id);

        const isPublicAuctionDisplayDoc =
            (doc.entity_name === "PRODUCT" && ["PRODUCT_IMAGE", "PRODUCT_VIDEO"].includes(doc.document_type)) ||
            (doc.entity_name === "PRODUCT_REQUEST" && doc.document_type === "EXPERT_VERIFICATION_REPORT");

        if (!isAdmin && !isUploader && !isPublicAuctionDisplayDoc) {
            await assertEntityAccess(doc.entity_name, doc.entity_id, req.user);
        }

        const wantMeta = req.query.meta === "true";
        const cloudinarySignedUrl = getAuthorizedCloudinaryUrl(doc.document_link);

        if (!wantMeta && cloudinarySignedUrl) {
            const upstream = await fetch(cloudinarySignedUrl);
            if (!upstream.ok) {
                throw new AppError("Stored Cloudinary document is unavailable", 502);
            }
            const arrayBuffer = await upstream.arrayBuffer();
            const contentType = upstream.headers.get("content-type") || "application/octet-stream";

            res.setHeader("Content-Type", contentType);
            res.setHeader("Cache-Control", "private, no-store");
            res.setHeader("X-Content-Type-Options", "nosniff");
            return res.send(Buffer.from(arrayBuffer));
        }

        if (!wantMeta && doc.document_link && doc.document_link.startsWith("private://")) {
            const filename = path.basename(doc.document_link.slice("private://".length));
            const filePath = path.join(PRIVATE_UPLOADS_DIR, filename);

            if (!filePath.startsWith(PRIVATE_UPLOADS_DIR) || !fs.existsSync(filePath)) {
                throw new AppError("Stored document file is unavailable", 404);
            }

            res.setHeader("Cache-Control", "private, no-store");
            res.setHeader("X-Content-Type-Options", "nosniff");
            return res.sendFile(filePath);
        }

        return res.status(200).json({
            success: true,
            data: {
                ...formatDocumentMeta(doc),
                signed_url: cloudinarySignedUrl || doc.document_link,
            },
        });
    } catch (error) {
        return next(error);
    }
};

export const deleteDocument = async (req, res, next) => {
    try {
        const doc = await documentRepository.findById(req.params.id);
        if (!doc) {
            throw new AppError("Document not found", 404);
        }

        const isAdmin = req.user.role === "ADMIN";
        const isUploader = doc.user_id && String(doc.user_id) === String(req.user.user_id);

        if (!isAdmin && !isUploader) {
            throw new AppError("Forbidden: you do not have permission to delete this document", 403);
        }

        if (doc.entity_name === "KYC" && !isAdmin) {
            const kycRecord = await kycRepository.findById(doc.entity_id);
            if (
                kycRecord &&
                (kycRecord.kyc_status === "PENDING" || kycRecord.kyc_status === "APPROVED")
            ) {
                throw new AppError(
                    "Cannot delete documents while KYC is pending review or approved",
                    409
                );
            }
        }

        await documentRepository.softDeleteById(doc.document_id);
        await deleteCloudinaryAsset(doc.document_link);

        return res.status(200).json({
            success: true,
            message: "Document deleted successfully",
        });
    } catch (error) {
        return next(error);
    }
};
