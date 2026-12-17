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
import {
    productRouter,
    verificationRequestRouter,
    expertPortalRouter,
    adminProductRouter,
    adminVerificationRouter,
} from "./routes/product.routes.js";
import {
    auctionRouter,
    participationRouter,
    bidRouter,
    adminAuctionRouter,
} from "./routes/auction.routes.js";
import {
    paymentRouter,
    refundRouter,
    orderRouter,
    settlementRouter,
    webhookRouter,
    adminPaymentRouter,
    adminRefundRouter,
    adminOrderRouter,
    adminShipmentRouter,
    adminSettlementRouter,
} from "./routes/finance.routes.js";
import { disputeRouter, adminDisputeRouter } from "./routes/dispute.routes.js";
import notificationRoutes from "./routes/notification.routes.js";
import adminRoutes from "./routes/admin.routes.js";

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
    } catch {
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

// ==================== API v1 Routes ====================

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

app.use("/api/v1/products", productRouter);
app.use("/api/v1/verification-requests", verificationRequestRouter);
app.use("/api/v1/verification", expertPortalRouter);

app.use("/api/v1/auctions", auctionRouter);
app.use("/api/v1/participations", participationRouter);
app.use("/api/v1/bids", bidRouter);

app.use("/api/v1/payments", paymentRouter);
app.use("/api/v1/refunds", refundRouter);
app.use("/api/v1/orders", orderRouter);
app.use("/api/v1/settlements", settlementRouter);
app.use("/api/v1/webhooks", webhookRouter);

app.use("/api/v1/disputes", disputeRouter);
app.use("/api/v1/notifications", notificationRoutes);

// Admin Routes
app.use("/api/v1/admin/kyc", adminKycRouter);
app.use("/api/v1/admin/categories", adminCategoryRouter);
app.use("/api/v1/admin/experts", adminExpertRouter);
app.use("/api/v1/admin/products", adminProductRouter);
app.use("/api/v1/admin/verification-requests", adminVerificationRouter);
app.use("/api/v1/admin/auctions", adminAuctionRouter);
app.use("/api/v1/admin/payments", adminPaymentRouter);
app.use("/api/v1/admin/refunds", adminRefundRouter);
app.use("/api/v1/admin/orders", adminOrderRouter);
app.use("/api/v1/admin/shipments", adminShipmentRouter);
app.use("/api/v1/admin/settlements", adminSettlementRouter);
app.use("/api/v1/admin/disputes", adminDisputeRouter);
app.use("/api/v1/admin", adminRoutes);

app.use((req, res) => {
    res.status(404).json({
        success: false,
        message: "Route not found",
    });
});

app.use(errorHandler);

export default app;
