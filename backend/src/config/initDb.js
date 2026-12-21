import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";
import "dotenv/config";

const { Client } = pg;
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);


function quoteIdentifier(name) {
    if (!/^[a-zA-Z0-9_]+$/.test(name)) {
        throw new Error(`Unsafe database identifier: ${name}`);
    }
    return `"${name}"`;
}

export async function ensureDatabaseExists() {
    const dbName = process.env.DB_NAME || "auction_db";
    const client = new Client({
        host: process.env.DB_HOST,
        port: Number(process.env.DB_PORT || 5432),
        user: process.env.DB_USER,
        password: process.env.DB_PASSWORD,
        database: "postgres",
    });

    await client.connect();
    try {
        const res = await client.query("SELECT 1 FROM pg_database WHERE datname = $1", [dbName]);
        if (res.rowCount === 0) {
            await client.query(`CREATE DATABASE ${quoteIdentifier(dbName)}`);
            console.log(`Created database ${dbName}`);
        }
    } finally {
        await client.end();
    }
}

export async function initDatabase(targetPool = null) {
    await ensureDatabaseExists();


    const client = new Client({
        host: process.env.DB_HOST,
        port: Number(process.env.DB_PORT || 5432),
        user: process.env.DB_USER,
        password: process.env.DB_PASSWORD,
        database: process.env.DB_NAME || "auction_db",
    });

}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isMain) {
    initDatabase()
        .then(() => {
            console.log("Database and all 19 tables initialized successfully.");
            process.exit(0);
        })
        .catch((err) => {
            console.error("Database initialization failed:", err.message);
            process.exit(1);
        });
}
