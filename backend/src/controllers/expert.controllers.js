import * as expertRepository from "../repositories/expert.repository.js";
import AppError from "../utils/AppError.js";

export const getAvailableExperts = async (req, res, next) => {
    try {
        const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
        const experts = await expertRepository.findAvailableExperts(search || undefined);

        return res.status(200).json({
            success: true,
            data: experts,
        });
    } catch (error) {
        return next(error);
    }
};

export const adminListExperts = async (req, res, next) => {
    try {
        const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
        const includeDeleted = req.query.include_deleted === "true";

        let isAvailable;
        if (req.query.is_available === "true") isAvailable = true;
        else if (req.query.is_available === "false") isAvailable = false;

        const experts = await expertRepository.findAllAdmin({
            is_available: isAvailable,
            include_deleted: includeDeleted,
            search: search || undefined,
        });

        return res.status(200).json({
            success: true,
            data: experts,
        });
    } catch (error) {
        return next(error);
    }
};

export const adminCreateExpert = async (req, res, next) => {
    try {
        const existing = await expertRepository.findByEmail(req.body.email);
        if (existing) {
            throw new AppError("Expert email already exists", 409);
        }

        const expert = await expertRepository.createExpert(req.body);

        return res.status(201).json({
            success: true,
            message: "Expert added successfully",
            data: expert,
        });
    } catch (error) {
        return next(error);
    }
};

export const adminUpdateExpert = async (req, res, next) => {
    try {
        const expertId = req.params.id;
        const current = await expertRepository.findById(expertId);
        if (!current) {
            throw new AppError("Expert not found", 404);
        }

        if (req.body.email) {
            const duplicate = await expertRepository.findByEmail(req.body.email);
            if (duplicate && String(duplicate.expert_id) !== String(expertId)) {
                throw new AppError("Expert email already exists", 409);
            }
        }

        const updated = await expertRepository.updateExpert(expertId, req.body);

        return res.status(200).json({
            success: true,
            message: "Expert updated successfully",
            data: updated,
        });
    } catch (error) {
        return next(error);
    }
};

export const adminDeactivateExpert = async (req, res, next) => {
    try {
        const deactivated = await expertRepository.deactivateExpert(req.params.id);
        if (!deactivated) {
            throw new AppError("Expert not found", 404);
        }

        return res.status(200).json({
            success: true,
            message: "Expert deactivated successfully",
            data: deactivated,
        });
    } catch (error) {
        return next(error);
    }
};

export const adminActivateExpert = async (req, res, next) => {
    try {
        const activated = await expertRepository.activateExpert(req.params.id);
        if (!activated) {
            throw new AppError("Archived expert not found", 404);
        }

        return res.status(200).json({
            success: true,
            message: "Expert activated successfully",
            data: activated,
        });
    } catch (error) {
        return next(error);
    }
};