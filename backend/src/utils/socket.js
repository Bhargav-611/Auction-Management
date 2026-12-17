import { verifyAccessToken } from "./jwt.js";
import * as userRepository from "../repositories/user.repository.js";
import pool from "../config/db.js";

export function configureSocketServer(io) {
    io.use(async (socket, next) => {
        try {
            const rawToken =
                socket.handshake.auth?.token ||
                (typeof socket.handshake.headers?.authorization === "string" &&
                socket.handshake.headers.authorization.startsWith("Bearer ")
                    ? socket.handshake.headers.authorization.slice(7).trim()
                    : null);

            if (!rawToken) {
                socket.user = null;
                return next();
            }

            const payload = verifyAccessToken(rawToken);
            const user = await userRepository.findById(payload.userId);
            socket.user = user && user.status === "ACTIVE" ? user : null;
            return next();
        } catch {
            socket.user = null;
            return next();
        }
    });

    io.on("connection", (socket) => {
        socket.on("notification:subscribe", () => {
            if (!socket.user) {
                socket.emit("socket:error", { message: "Authentication required" });
                return;
            }
            socket.join(`user:${socket.user.user_id}`);
            socket.emit("notification:subscribed", { user_id: socket.user.user_id });
        });

        socket.on("auction:join-room", async (payload) => {
            const auctionId = Number(payload?.auctionId || payload?.auction_id || payload);
            if (!Number.isInteger(auctionId) || auctionId <= 0) {
                socket.emit("socket:error", { message: "Invalid auction ID" });
                return;
            }

            try {
                const res = await pool.query(
                    `SELECT a.auction_id, a.status, p.user_id AS seller_id
                     FROM auctions a
                     JOIN product_requests pr ON pr.product_request_id = a.product_request_id
                     JOIN products p ON p.product_id = pr.product_id
                     WHERE a.auction_id = $1 AND a.deleted_at IS NULL LIMIT 1`,
                    [auctionId]
                );
                const auction = res.rows[0];
                if (!auction) {
                    socket.emit("socket:error", { message: "Auction not found" });
                    return;
                }

                const isPubliclyVisible = ["UPCOMING", "LIVE", "COMPLETED"].includes(auction.status);
                const isOwnerOrAdmin =
                    socket.user &&
                    (socket.user.role === "ADMIN" ||
                        String(socket.user.user_id) === String(auction.seller_id));

                if (!isPubliclyVisible && !isOwnerOrAdmin) {
                    socket.emit("socket:error", { message: "Not authorized to join this auction room" });
                    return;
                }

                socket.join(`auction:${auctionId}`);
                socket.emit("auction:joined", { auction_id: auctionId });
            } catch {
                socket.emit("socket:error", { message: "Failed to join auction room" });
            }
        });

        socket.on("auction:leave-room", (payload) => {
            const auctionId = Number(payload?.auctionId || payload?.auction_id || payload);
            if (Number.isInteger(auctionId) && auctionId > 0) {
                socket.leave(`auction:${auctionId}`);
            }
        });
    });
}
