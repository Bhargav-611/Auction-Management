import {
    DOCUMENT_CATEGORIES,
    DOCUMENT_TYPES_BY_CATEGORY,
    getDocumentTypesForCategory,
    isValidDocumentCategory,
} from "../constants/documentTypes.js";
import AppError from "../utils/AppError.js";

export const getDocumentTypes = async (req, res, next) => {
    try {
        const rawCategory = typeof req.query.category === "string"
            ? req.query.category.trim().toUpperCase()
            : "";
        const includeCommon = req.query.includeCommon === "true";

        if (!rawCategory) {
            return res.status(200).json({
                success: true,
                data: {
                    categories: DOCUMENT_CATEGORIES,
                    grouped: DOCUMENT_TYPES_BY_CATEGORY,
                },
            });
        }

        if (!isValidDocumentCategory(rawCategory)) {
            throw new AppError(
                `Invalid document category '${rawCategory}'. Allowed categories: ${DOCUMENT_CATEGORIES.join(", ")}`,
                400
            );
        }

        const documentTypes = getDocumentTypesForCategory(rawCategory, { includeCommon });

        return res.status(200).json({
            success: true,
            data: {
                category: rawCategory,
                document_types: documentTypes,
            },
        });
    } catch (error) {
        return next(error);
    }
};
