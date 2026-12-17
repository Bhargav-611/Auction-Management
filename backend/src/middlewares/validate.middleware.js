function formatIssues(issues) {
    return issues.map((issue) => ({
        field: issue.path.join("."),
        message: issue.message,
    }));
}

export const validate = (schema) => {
    return (req, res, next) => {
        const result = schema.safeParse(req.body ?? {});

        if (!result.success) {
            return res.status(400).json({
                success: false,
                message: "Validation failed",
                errors: formatIssues(result.error.issues),
            });
        }

        req.body = result.data;
        return next();
    };
};

export const validateParams = (schema) => {
    return (req, res, next) => {
        const result = schema.safeParse(req.params);

        if (!result.success) {
            return res.status(400).json({
                success: false,
                message: "Validation failed",
                errors: formatIssues(result.error.issues),
            });
        }

        req.params = result.data;
        return next();
    };
};
