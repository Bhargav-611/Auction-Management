import fs from "node:fs";
import path from "node:path";
import multer from "multer";
import AppError from "../utils/AppError.js";

export const PRIVATE_UPLOADS_DIR = path.resolve(process.cwd(), "private_uploads");

const ALLOWED_EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".webp", ".pdf", ".mp4", ".mov", ".webm"]);
const ALLOWED_MIME_TYPES = new Set([
    "image/jpeg",
    "image/png",
    "image/webp",
    "application/pdf",
    "video/mp4",
    "video/quicktime",
    "video/webm",
]);

const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: 5 * 1024 * 1024, // 5 MB
        files: 1,
    },
    fileFilter: (req, file, cb) => {
        const ext = path.extname(file.originalname || "").toLowerCase();
        if (!ALLOWED_EXTENSIONS.has(ext) || !ALLOWED_MIME_TYPES.has(file.mimetype)) {
            return cb(
                new AppError(
                    "Unsupported file type. Allowed: JPG, PNG, WEBP, PDF, MP4, MOV, WEBM",
                    400
                )
            );
        }
        return cb(null, true);
    },
});

export const uploadPrivateFile = (req, res, next) => {
    const contentType = req.headers["content-type"] || "";
    if (!contentType.includes("multipart/form-data")) {
        return next();
    }

    upload.single("file")(req, res, (err) => {
        if (!err) return next();
        if (err instanceof multer.MulterError) {
            if (err.code === "LIMIT_FILE_SIZE") {
                return next(new AppError("File size must not exceed 5 MB", 400));
            }
            return next(new AppError(err.message, 400));
        }
        return next(err);
    });
};

export function removePrivateFileByLink(documentLink) {
    if (!documentLink || !documentLink.startsWith("private://")) return;
    const filename = path.basename(documentLink.slice("private://".length));
    const fullPath = path.join(PRIVATE_UPLOADS_DIR, filename);
    if (fullPath.startsWith(PRIVATE_UPLOADS_DIR) && fs.existsSync(fullPath)) {
        try {
            fs.unlinkSync(fullPath);
        } catch {
            // Ignore cleanup failure
        }
    }
}
