import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";
import "dotenv/config";

const { Client } = pg;
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DEFAULT_CATEGORIES = [
    { category_id: 1, category_name: "Vintage Watches", commission_percentage: 8.5, is_active: true },
    { category_id: 2, category_name: "Fine Art", commission_percentage: 10.0, is_active: true },
    { category_id: 3, category_name: "Vintage Cameras", commission_percentage: 7.5, is_active: true },
    { category_id: 4, category_name: "Coins & Numismatics", commission_percentage: 6.0, is_active: true },
    { category_id: 5, category_name: "Musical Instruments", commission_percentage: null, is_active: true },
    { category_id: 6, category_name: "Textiles & Decor", commission_percentage: null, is_active: true },
];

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

export async function ensureSchema(targetPool) {
    const schemaPath = path.join(__dirname, "schema.sql");
    const schemaSql = fs.readFileSync(schemaPath, "utf8");
    await targetPool.query(schemaSql);

    // Seed singleton platform_settings row
    await targetPool.query("INSERT INTO platform_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING");

    // Seed default categories if table is empty
    const catCount = await targetPool.query("SELECT COUNT(*)::int AS cnt FROM categories");
    if (catCount.rows[0].cnt === 0) {
        for (const c of DEFAULT_CATEGORIES) {
            await targetPool.query(
                `INSERT INTO categories (category_id, category_name, commission_percentage, is_active)
                 VALUES ($1, $2, $3, $4)
                 ON CONFLICT (category_id) DO NOTHING`,
                [c.category_id, c.category_name, c.commission_percentage, c.is_active]
            );
        }
        await targetPool.query("SELECT setval(pg_get_serial_sequence('categories', 'category_id'), COALESCE((SELECT MAX(category_id) FROM categories), 1), true)");
    }
}

export async function initDatabase(targetPool = null) {
    await ensureDatabaseExists();

    if (targetPool) {
        await ensureSchema(targetPool);
        return;
    }

    const client = new Client({
        host: process.env.DB_HOST,
        port: Number(process.env.DB_PORT || 5432),
        user: process.env.DB_USER,
        password: process.env.DB_PASSWORD,
        database: process.env.DB_NAME || "auction_db",
    });

    await client.connect();
    try {
        await ensureSchema(client);
    } finally {
        await client.end();
    }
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
