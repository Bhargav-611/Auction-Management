import * as userRepository from "../repositories/user.repository.js";
import AppError from "../utils/AppError.js";

function maskIfsc(ifscCode) {
    if (!ifscCode) return null;
    const len = ifscCode.length;
    if (len <= 6) return `${ifscCode.slice(0, 2)}${"*".repeat(Math.max(0, len - 2))}`;
    return `${ifscCode.slice(0, 4)}${"*".repeat(len - 7)}${ifscCode.slice(-3)}`;
}

function formatMaskedBankDetails(record) {
    if (!record) {
        return {
            has_bank_details: false,
            kyc_id: null,
            account_holder_name: null,
            masked_ifsc: null,
            updated_at: null,
        };
    }

    return {
        has_bank_details: true,
        kyc_id: record.kyc_id,
        account_holder_name: record.account_holder_name,
        masked_ifsc: maskIfsc(record.ifsc_code),
        updated_at: record.updated_at,
    };
}

export const getMe = async (req, res, next) => {
    try {
        return res.status(200).json({
            success: true,
            data: req.user,
        });
    } catch (error) {
        return next(error);
    }
};

export const updateMe = async (req, res, next) => {
    try {
        const userId = req.user.user_id;
        const updates = req.body;

        if (updates.username && updates.username !== req.user.username) {
            const existing = await userRepository.findByUsername(updates.username);
            if (existing && String(existing.user_id) !== String(userId)) {
                throw new AppError("Username already exists", 409);
            }
        }

        const updatedUser = await userRepository.updateProfile(userId, updates);
        if (!updatedUser) {
            throw new AppError("User not found", 404);
        }

        return res.status(200).json({
            success: true,
            message: "Profile updated successfully",
            data: updatedUser,
        });
    } catch (error) {
        return next(error);
    }
};

export const getMyDashboard = async (req, res, next) => {
    try {
        const stats = await userRepository.getDashboardStats(req.user.user_id);

        return res.status(200).json({
            success: true,
            data: {
                profile: {
                    user_id: req.user.user_id,
                    username: req.user.username,
                    legal_first_name: req.user.legal_first_name,
                    legal_last_name: req.user.legal_last_name,
                    status: req.user.status,
                    kyc_status: req.user.kyc_status,
                },
                stats,
            },
        });
    } catch (error) {
        return next(error);
    }
};

export const getMyBankDetails = async (req, res, next) => {
    try {
        const record = await userRepository.findBankDetailsByUserId(req.user.user_id);

        return res.status(200).json({
            success: true,
            data: formatMaskedBankDetails(record),
        });
    } catch (error) {
        return next(error);
    }
};

export const updateMyBankDetails = async (req, res, next) => {
    try {
        const record = await userRepository.upsertBankDetails(req.user.user_id, req.body);

        return res.status(200).json({
            success: true,
            message: "Bank details updated successfully",
            data: formatMaskedBankDetails(record),
        });
    } catch (error) {
        return next(error);
    }
};
