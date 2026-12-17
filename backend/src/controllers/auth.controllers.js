import bcrypt from "bcryptjs";
import * as userRepository from "../repositories/user.repository.js";
import AppError from "../utils/AppError.js";
import {
    signAccessToken,
    revokeToken,
    setAuthCookie,
    clearAuthCookie,
} from "../utils/jwt.js";

function sanitizeUser(user) {
    if (!user) return null;
    const { password, ...safeUser } = user;
    return safeUser;
}

export const register = async (req, res, next) => {
    try {
        const userData = req.body;

        const existingUsername = await userRepository.findByUsername(userData.username);
        if (existingUsername) {
            throw new AppError("Username already exists", 409);
        }

        const existingEmail = await userRepository.findByEmail(userData.email);
        if (existingEmail) {
            throw new AppError("Email already registered", 409);
        }

        const hashedPassword = await bcrypt.hash(userData.password, 12);

        const user = await userRepository.createUser({
            ...userData,
            password: hashedPassword,
        });

        const accessToken = signAccessToken(user);
        setAuthCookie(res, accessToken);

        return res.status(201).json({
            success: true,
            message: "Registration successful",
            data: {
                user: sanitizeUser(user),
                accessToken,
            },
        });
    } catch (error) {
        return next(error);
    }
};

export const login = async (req, res, next) => {
    try {
        const identifier = req.body.identifier || req.body.email || req.body.username;
        const { password } = req.body;

        const user = await userRepository.findByIdentifierWithPassword(identifier);
        if (!user) {
            throw new AppError("Invalid credentials", 401);
        }

        const passwordMatches = await bcrypt.compare(password, user.password);
        if (!passwordMatches) {
            throw new AppError("Invalid credentials", 401);
        }

        if (user.status !== "ACTIVE") {
            throw new AppError(`Account is ${user.status.toLowerCase()}`, 403);
        }

        const accessToken = signAccessToken(user);
        setAuthCookie(res, accessToken);

        return res.status(200).json({
            success: true,
            message: "Login successful",
            data: {
                user: sanitizeUser(user),
                accessToken,
            },
        });
    } catch (error) {
        return next(error);
    }
};

export const logout = async (req, res, next) => {
    try {
        if (req.authToken) {
            revokeToken(req.authToken);
        }
        clearAuthCookie(res);

        return res.status(200).json({
            success: true,
            message: "Logged out successfully",
        });
    } catch (error) {
        return next(error);
    }
};
