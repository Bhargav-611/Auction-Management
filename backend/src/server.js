import "dotenv/config";
import { createServer } from "node:http";
import { Server } from "socket.io";

import app from "./app.js";
import { connectDB } from "./config/db.js";
import { configureSocketServer } from "./utils/socket.js";
import { syncAuctionStatuses } from "./utils/auctionEngine.js";

const PORT = process.env.PORT || 5000;

const server = createServer(app);

const allowedOrigins = (process.env.CLIENT_URL || "http://localhost:3000")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

const io = new Server(server, {
    cors: {
        origin: allowedOrigins,
        credentials: true,
    },
});

app.set("io", io);
configureSocketServer(io);

const startServer = async () => {
    try {
        await connectDB();
        await syncAuctionStatuses(io);

        setInterval(() => {
            syncAuctionStatuses(io);
        }, 15_000);

        server.listen(PORT, () => {
            console.log(`Server running on http://localhost:${PORT}`);
        });
    } catch (error) {
        console.error("Server startup failed:", error.message);
        process.exit(1);
    }
};

server.on("error", (error) => {
    console.error("Server error:", error.message);
    process.exit(1);
});

startServer();
