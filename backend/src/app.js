import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import "dotenv/config";

import pool from "./config/db.js";

// Routes
import authRoutes from "./routes/auth.routes.js";
import userRoutes from "./routes/user.routes.js";
import addressRoutes from "./routes/address.routes.js";
import kycRoutes, { adminKycRouter } from "./routes/kyc.routes.js";
import categoryRoutes, { adminCategoryRouter } from "./routes/category.routes.js";
import expertRoutes, { adminExpertRouter } from "./routes/expert.routes.js";
import documentTypeRoutes from "./routes/documentType.routes.js";
import documentRoutes from "./routes/document.routes.js";

// Middlewares
import { errorHandler } from "./middlewares/error.middleware.js";

const app = express();

// ==================== Global Middlewares ====================

app.use(helmet());

const allowedOrigins = (process.env.CLIENT_URL || "http://localhost:3000")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

app.use(cors({
    origin: allowedOrigins,
    credentials: true,
}));

app.use(express.json({ limit: "100kb" }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// ==================== Test APIs ====================

app.get("/api/ip", (req, res) => {
    try {
        res.status(200).json({
            success: true,
            ipAddress: req.ip,
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to get IP address",
        });
    }
});

app.get("/api/health", async (req, res, next) => {
    try {
        await pool.query("SELECT 1");

        res.status(200).json({
            success: true,
            message: "Auction API is running",
            database: "Connected",
        });
    } catch (error) {
        next(error);
    }
});


app.use("/api/document-types", documentTypeRoutes);
app.use("/api/v1/document-types", documentTypeRoutes);
app.use("/api/documents", documentRoutes);
app.use("/api/v1/documents", documentRoutes);

app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/users", userRoutes);
app.use("/api/v1/addresses", addressRoutes);
app.use("/api/v1/kyc", kycRoutes);
app.use("/api/v1/categories", categoryRoutes);
app.use("/api/v1/experts", expertRoutes);

app.use("/api/v1/admin/kyc", adminKycRouter);
app.use("/api/v1/admin/categories", adminCategoryRouter);
app.use("/api/v1/admin/experts", adminExpertRouter);


app.use((req, res) => {
    res.status(404).json({
        success: false,
        message: "Route not found",
    });
});


app.use(errorHandler);

export default app;