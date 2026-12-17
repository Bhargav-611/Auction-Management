import pg from "pg";
import "dotenv/config";
import { ensureDatabaseExists, ensureSchema } from "./initDb.js";

const { Pool } = pg;

const pool = new Pool({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,

    max: 20,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 5000,
});

pool.on("error", (error) => {
    console.error("Unexpected database error:", error);
});

export const connectDB = async () => {
    try {
        await ensureDatabaseExists();
        await pool.query("SELECT 1");
        await ensureSchema(pool);
        console.log("PostgreSQL connected and schema verified successfully");
    } catch (error) {
        console.error("Database connection failed:", error.message);
        throw error;
    }
};

export default pool;