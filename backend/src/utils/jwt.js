import crypto from "node:crypto";
import jwt from "jsonwebtoken";

const ACCESS_SECRET = process.env.JWT_SECRET;
const ACCESS_EXPIRES_IN = process.env.JWT_EXPIRES_IN || "1d";

// In-memory store of revoked JTIs (jti -> expMs) for logout
const revokedTokens = new Map();

function pruneRevokedTokens() {
    const now = Date.now();
    for (const [jti, expMs] of revokedTokens.entries()) {
        if (expMs <= now) {
            revokedTokens.delete(jti);
        }
    }
}

export function signAccessToken(user) {
    return jwt.sign(
        {
            userId: Number(user.user_id),
            role: user.role,
            type: "access",
            jti: crypto.randomUUID(),
        },
        ACCESS_SECRET,
        { expiresIn: ACCESS_EXPIRES_IN }
    );
}

export function verifyAccessToken(token) {
    const payload = jwt.verify(token, ACCESS_SECRET);
    if (payload.type !== "access" || isTokenRevoked(payload.jti)) {
        throw new jwt.JsonWebTokenError("Invalid access token");
    }
    return payload;
}

export function revokeToken(token) {
    if (!token) return;
    try {
        const payload = jwt.verify(token, ACCESS_SECRET, { ignoreExpiration: false });
        if (payload?.jti) {
            pruneRevokedTokens();
            const expMs = payload.exp ? payload.exp * 1000 : Date.now() + 24 * 60 * 60 * 1000;
            revokedTokens.set(payload.jti, expMs);
        }
    } catch {
        // Ignore invalid/already-expired tokens during logout
    }
}

export function isTokenRevoked(jti) {
    if (!jti) return false;
    pruneRevokedTokens();
    return revokedTokens.has(jti);
}

export function getCookieOptions(maxAgeMs) {
    return {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        maxAge: maxAgeMs,
    };
}

export function setAuthCookie(res, accessToken) {
    res.cookie("accessToken", accessToken, getCookieOptions(24 * 60 * 60 * 1000));
}

export function clearAuthCookie(res) {
    res.clearCookie("accessToken", {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
    });
}
