export const errorHandler = (error, req, res, next) => {
    if (res.headersSent) {
        return next(error);
    }

    if (error.type === "entity.parse.failed") {
        return res.status(400).json({
            success: false,
            message: "Invalid JSON request",
        });
    }

    if (error.type === "entity.too.large") {
        return res.status(413).json({
            success: false,
            message: "Request body too large",
        });
    }

    if (error.isOperational) {
        return res.status(error.statusCode).json({
            success: false,
            message: error.message,
        });
    }

    if (error.code === "23505") {
        return res.status(409).json({
            success: false,
            message: "Resource already exists",
        });
    }

    if (error.code === "22P02") {
        return res.status(400).json({
            success: false,
            message: "Invalid input format",
        });
    }

    console.error({
        name: error.name,
        code: error.code,
        message: error.message,
    });

    return res.status(500).json({
        success: false,
        message: "Internal server error",
    });
};
