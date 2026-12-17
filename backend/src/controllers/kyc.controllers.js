import * as kycRepository from "../repositories/kyc.repository.js";
import { DOCUMENT_TYPES_BY_CATEGORY } from "../constants/documentTypes.js";
import AppError from "../utils/AppError.js";

const ALLOWED_KYC_STATUSES = new Set(["NOT_SUBMITTED", "PENDING", "APPROVED", "REJECTED"]);
const REQUIRED_KYC_DOC_TYPES = DOCUMENT_TYPES_BY_CATEGORY.KYC.map((d) => d.value);

export const submitKyc = async (req, res, next) => {
    try {
        const { kyc_status, user_id } = req.user;

        if (kyc_status === "APPROVED") {
            throw new AppError("KYC is already approved", 409);
        }
        if (kyc_status === "PENDING") {
            throw new AppError("KYC submission is already pending review", 409);
        }
        if (kyc_status === "REJECTED") {
            throw new AppError(
                "KYC was rejected; please resubmit using PATCH /api/v1/kyc/:id",
                409
            );
        }

        const existingKyc = await kycRepository.findLatestByUserId(user_id);
        const existingDocs = existingKyc
            ? await kycRepository.findDocumentsByKycId(existingKyc.kyc_id)
            : [];
        const providedDocs = req.body.documents || [];
        const uploadedTypes = new Set([
            ...existingDocs.map((d) => d.document_type),
            ...providedDocs.map((d) => d.document_type),
        ]);

        const missingTypes = REQUIRED_KYC_DOC_TYPES.filter((t) => !uploadedTypes.has(t));
        if (missingTypes.length > 0) {
            throw new AppError(
                `All required KYC documents must be uploaded before submitting. Missing: ${missingTypes.join(", ")}`,
                400
            );
        }

        const kyc = await kycRepository.submitKycTx(user_id, req.body);

        return res.status(201).json({
            success: true,
            message: "KYC submitted for verification",
            data: kyc,
        });
    } catch (error) {
        return next(error);
    }
};

export const getMyKyc = async (req, res, next) => {
    try {
        const kyc = await kycRepository.findLatestByUserId(req.user.user_id);
        if (!kyc) {
            return res.status(200).json({
                success: true,
                data: {
                    kyc_status: req.user.kyc_status,
                    kyc: null,
                    documents: [],
                },
            });
        }

        const documents = await kycRepository.findDocumentsByKycId(kyc.kyc_id);
        return res.status(200).json({
            success: true,
            data: {
                kyc_status: kyc.kyc_status,
                kyc,
                documents,
            },
        });
    } catch (error) {
        return next(error);
    }
};

export const resubmitKyc = async (req, res, next) => {
    try {
        const kycId = req.params.id;
        const kyc = await kycRepository.findById(kycId);

        if (!kyc) {
            throw new AppError("KYC request not found", 404);
        }
        if (String(kyc.user_id) !== String(req.user.user_id)) {
            throw new AppError("Forbidden: you do not own this KYC request", 403);
        }
        if (kyc.kyc_status !== "REJECTED") {
            throw new AppError("Only rejected KYC requests can be resubmitted", 409);
        }
        if (Number(kyc.remaining_resubmissions) <= 0) {
            throw new AppError("Maximum KYC resubmission attempts exceeded", 403);
        }

        const existingDocs = await kycRepository.findDocumentsByKycId(kycId);
        const uploadedTypes = new Set([
            ...existingDocs.map((d) => d.document_type),
            ...(req.body.documents || []).map((d) => d.document_type),
        ]);
        const missingTypes = REQUIRED_KYC_DOC_TYPES.filter((t) => !uploadedTypes.has(t));
        if (missingTypes.length > 0) {
            throw new AppError(
                `All required KYC documents must be uploaded before resubmitting. Missing: ${missingTypes.join(", ")}`,
                400
            );
        }

        const updated = await kycRepository.resubmitKycTx(kycId, req.user.user_id, req.body);

        return res.status(200).json({
            success: true,
            message: "KYC resubmitted for verification",
            data: updated,
        });
    } catch (error) {
        return next(error);
    }
};

export const adminListKyc = async (req, res, next) => {
    try {
        const rawStatus = typeof req.query.status === "string" ? req.query.status.trim().toUpperCase() : "";
        if (rawStatus && !ALLOWED_KYC_STATUSES.has(rawStatus)) {
            throw new AppError("Invalid KYC status filter", 400);
        }

        const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
        const page = Math.max(1, Number.parseInt(String(req.query.page || "1"), 10) || 1);
        const limit = Math.min(100, Math.max(1, Number.parseInt(String(req.query.limit || "20"), 10) || 20));

        const result = await kycRepository.findAllAdmin({
            status: rawStatus || undefined,
            search: search || undefined,
            page,
            limit,
        });

        return res.status(200).json({
            success: true,
            data: result,
        });
    } catch (error) {
        return next(error);
    }
};

export const adminGetKycById = async (req, res, next) => {
    try {
        const kyc = await kycRepository.findById(req.params.id);
        if (!kyc) {
            throw new AppError("KYC request not found", 404);
        }

        const documents = await kycRepository.findDocumentsByKycId(kyc.kyc_id);
        return res.status(200).json({
            success: true,
            data: {
                ...kyc,
                documents,
            },
        });
    } catch (error) {
        return next(error);
    }
};

export const adminReviewKyc = async (req, res, next) => {
    try {
        const kycId = req.params.id;
        const kyc = await kycRepository.findById(kycId);

        if (!kyc) {
            throw new AppError("KYC request not found", 404);
        }
        if (kyc.kyc_status !== "PENDING") {
            throw new AppError("Only pending KYC requests can be reviewed", 409);
        }

        const updated = await kycRepository.reviewKycTx(kycId, kyc.user_id, req.body);

        return res.status(200).json({
            success: true,
            message: `KYC ${req.body.status.toLowerCase()} successfully`,
            data: updated,
        });
    } catch (error) {
        return next(error);
    }
};
