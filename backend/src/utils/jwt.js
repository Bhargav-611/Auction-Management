import jwt from "jsonwebtoken";

const ACCESS_SECRET = process.env.JWT_SECRET;
const ACCESS_EXPIRES_IN = process.env.JWT_EXPIRES_IN || "1d";

export function signAccessToken(user) {
    return jwt.sign(
        {
            userId: Number(user.user_id),
            role: user.role,
            type: "access",
        },
        ACCESS_SECRET,
        { expiresIn: ACCESS_EXPIRES_IN }
    );
}

export function verifyAccessToken(token) {
    const payload = jwt.verify(token, ACCESS_SECRET);
    if (payload.type !== "access") {
        throw new jwt.JsonWebTokenError("Invalid access token");
    }
    return payload;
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
