import AppError from "../utils/AppError.js";
import { verifyAccessToken } from "../utils/jwt.js";
import * as userRepository from "../repositories/user.repository.js";

function extractAccessToken(req) {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith("Bearer ")) {
        return authHeader.slice(7).trim();
    }
    if (req.cookies?.accessToken) {
        return req.cookies.accessToken;
    }
    return null;
}

export const authenticate = async (req, res, next) => {
    try {
        const token = extractAccessToken(req);
        if (!token) {
            return next(new AppError("Authentication required", 401));
        }

        let payload;
        try {
            payload = verifyAccessToken(token);
        } catch {
            return next(new AppError("Invalid or expired token", 401));
        }

        const user = await userRepository.findById(payload.userId);
        if (!user) {
            return next(new AppError("User account not found", 401));
        }

        if (user.status !== "ACTIVE") {
            return next(new AppError(`Account is ${user.status.toLowerCase()}`, 403));
        }

        req.user = user;
        return next();
    } catch (error) {
        return next(error);
    }
};

export const optionalAuthenticate = async (req, res, next) => {
    try {
        const token = extractAccessToken(req);
        if (!token) {
            req.user = null;
            return next();
        }
        try {
            const payload = verifyAccessToken(token);
            const user = await userRepository.findById(payload.userId);
            req.user = user && user.status === "ACTIVE" ? user : null;
        } catch {
            req.user = null;
        }
        return next();
    } catch (error) {
        return next(error);
    }
};

export const authorizeRoles = (...allowedRoles) => {
    return (req, res, next) => {
        if (!req.user) {
            return next(new AppError("Authentication required", 401));
        }
        if (!allowedRoles.includes(req.user.role)) {
            return next(new AppError("Forbidden: insufficient permissions", 403));
        }
        return next();
    };
};

export const requireVerifiedUser = (req, res, next) => {
    if (!req.user) {
        return next(new AppError("Authentication required", 401));
    }
    if (req.user.kyc_status !== "APPROVED") {
        return next(new AppError("KYC verification must be approved to access this resource", 403));
    }
    return next();
};
