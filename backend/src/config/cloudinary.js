import { v2 as cloudinary } from "cloudinary";
import AppError from "../utils/AppError.js";

const SENSITIVE_ENTITIES = new Set([
    "USER",
    "KYC",
    "ORDER",
    "DISPUTE",
    "TRANSACTION",
    "INVOICE",
]);

function getCloudinaryConfig() {
    return {
        cloud_name: (process.env.CLOUDINARY_CLOUD_NAME || "").trim(),
        api_key: (process.env.CLOUDINARY_API_KEY || "").trim(),
        api_secret: (process.env.CLOUDINARY_API_SECRET || "").trim(),
    };
}

export function ensureCloudinaryConfigured() {
    const cfg = getCloudinaryConfig();
    if (!cfg.cloud_name) {
        throw new AppError(
            "Cloudinary cloud_name is not configured. Set CLOUDINARY_CLOUD_NAME in backend/.env.",
            500
        );
    }
    if (!cfg.api_key || !cfg.api_secret) {
        throw new AppError(
            "Cloudinary API credentials are not configured. Set CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET in backend/.env.",
            500
        );
    }
    cloudinary.config({ ...cfg, secure: true });
    return cfg;
}

export function resolveResourceType(mimetype = "") {
    if (mimetype.startsWith("video/")) return "video";
    if (mimetype.startsWith("image/")) return "image";
    return "raw";
}

export function resolveDeliveryType(entityName) {
    return SENSITIVE_ENTITIES.has(entityName) ? "private" : "upload";
}

export async function uploadBufferToCloudinary(
    buffer,
    { entityName, mimetype, originalname }
) {
    ensureCloudinaryConfigured();

    const resourceType = resolveResourceType(mimetype);
    const deliveryType = resolveDeliveryType(entityName);
    const folder = `voltage-bids/${entityName.toLowerCase()}`;

    return new Promise((resolve, reject) => {
        const uploadStream = cloudinary.uploader.upload_stream(
            {
                folder,
                resource_type: resourceType,
                type: deliveryType,
                use_filename: false,
                unique_filename: true,
                overwrite: false,
            },
            (error, result) => {
                if (error || !result) {
                    return reject(
                        new AppError(
                            error?.message || "Cloudinary upload failed",
                            502
                        )
                    );
                }
                return resolve({
                    secure_url: result.secure_url,
                    public_id: result.public_id,
                    resource_type: result.resource_type,
                    type: result.type,
                    format: result.format || "",
                    bytes: result.bytes,
                    originalname,
                });
            }
        );

        uploadStream.end(buffer);
    });
}

export function parseCloudinaryUrl(urlString) {
    if (typeof urlString !== "string") return null;
    try {
        const url = new URL(urlString);
        if (!url.hostname.endsWith("cloudinary.com")) return null;

        // Pattern: /<cloud_name>/<resource_type>/<type>/[s--sig--/][v12345/]<public_id[.ext]>
        const parts = url.pathname.split("/").filter(Boolean);
        if (parts.length < 4) return null;

        const resourceType = parts[1];
        const deliveryType = parts[2];
        let rest = parts.slice(3);

        if (rest[0] && /^s--.*--$/.test(rest[0])) {
            rest = rest.slice(1);
        }
        if (rest[0] && /^v\d+$/.test(rest[0])) {
            rest = rest.slice(1);
        }
        if (rest.length === 0) return null;

        const fullPath = decodeURIComponent(rest.join("/"));
        if (resourceType === "raw") {
            return {
                resource_type: resourceType,
                type: deliveryType,
                public_id: fullPath,
                format: "",
            };
        }

        const lastDot = fullPath.lastIndexOf(".");
        const publicId = lastDot > 0 ? fullPath.slice(0, lastDot) : fullPath;
        const format = lastDot > 0 ? fullPath.slice(lastDot + 1) : "";

        return {
            resource_type: resourceType,
            type: deliveryType,
            public_id: publicId,
            format,
        };
    } catch {
        return null;
    }
}

export function getAuthorizedCloudinaryUrl(documentLink, expiresInSeconds = 300) {
    const parsed = parseCloudinaryUrl(documentLink);
    if (!parsed) return null;

    if (parsed.type === "upload") {
        return documentLink;
    }

    ensureCloudinaryConfigured();
    const expiresAt = Math.floor(Date.now() / 1000) + expiresInSeconds;

    return cloudinary.utils.private_download_url(
        parsed.public_id,
        parsed.format,
        {
            resource_type: parsed.resource_type,
            type: parsed.type,
            expires_at: expiresAt,
        }
    );
}

export async function deleteCloudinaryAsset(documentLink) {
    const parsed = parseCloudinaryUrl(documentLink);
    if (!parsed) return;

    try {
        ensureCloudinaryConfigured();
        await cloudinary.uploader.destroy(parsed.public_id, {
            resource_type: parsed.resource_type,
            type: parsed.type,
            invalidate: true,
        });
    } catch {
        // Ignore best-effort Cloudinary cleanup failures
    }
}
