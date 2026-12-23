import pool from "../config/db.js";

const PRODUCT_COLUMNS = `
    p.product_id,
    p.user_id,
    p.category_id,
    c.category_name,
    p.title,
    p.brand,
    p.serial_number,
    p.description,
    p.condition,
    p.status,
    p.reauction_allowed_at,
    p.remaining_resubmissions,
    p.listed,
    p.remarks,
    p.created_at,
    p.updated_at
`;

export const createProductTx = async (userId, data) => {
    const client = await pool.connect();
    try {
        await client.query("BEGIN");

        const psRes = await client.query(
            "SELECT max_product_resubmissions FROM platform_settings WHERE id = 1 LIMIT 1"
        );
        const maxResub = psRes.rows[0]?.max_product_resubmissions ?? 3;

        const insertRes = await client.query(
            `
            INSERT INTO products (
                user_id, category_id, title, brand, serial_number,
                description, condition, status, remaining_resubmissions
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7, 'DRAFT', $8)
            RETURNING product_id
            `,
            [
                userId,
                data.category_id,
                data.title,
                data.brand ?? null,
                data.serial_number ?? null,
                data.description,
                data.condition || "USED",
                maxResub,
            ]
        );
        const productId = insertRes.rows[0].product_id;

        if (data.documents && data.documents.length > 0) {
            for (const doc of data.documents) {
                await client.query(
                    `
                    INSERT INTO documents (user_id, entity_id, entity_name, document_type, document_link)
                    VALUES ($1, $2, 'PRODUCT', $3, $4)
                    `,
                    [userId, productId, doc.document_type, doc.document_link]
                );
            }
        }

        await client.query("COMMIT");
        return findById(productId);
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
};

export const findByUserId = async (userId, { status, search } = {}) => {
    const conditions = ["p.user_id = $1", "p.deleted_at IS NULL"];
    const values = [userId];

    if (status) {
        values.push(status);
        conditions.push(`p.status = $${values.length}`);
    }
    if (search) {
        values.push(`%${search}%`);
        const idx = values.length;
        conditions.push(`(p.title ILIKE $${idx} OR COALESCE(p.brand, '') ILIKE $${idx})`);
    }

    const res = await pool.query(
        `
        SELECT ${PRODUCT_COLUMNS}
        FROM products p
        JOIN categories c ON c.category_id = p.category_id
        WHERE ${conditions.join(" AND ")}
        ORDER BY p.product_id DESC
        `,
        values
    );
    return res.rows;
};

export const findById = async (productId) => {
    const res = await pool.query(
        `
        SELECT p.product_id, p.user_id , p.status, p.remaining_resubmissions, p.reauction_allowed_at, u.username AS seller_username, u.legal_first_name AS seller_name
        FROM products p
        JOIN categories c ON c.category_id = p.category_id
        JOIN users u ON u.user_id = p.user_id
        WHERE p.product_id = $1 AND p.deleted_at IS NULL
        LIMIT 1
        `,
        [productId]
    );
    return res.rows[0] || null;
};

export const findProductDocuments = async (productId, { includeExpertReports = false } = {}) => {
    const productDocsRes = await pool.query(
        `
        SELECT document_id, entity_name, entity_id, document_type, document_link, created_at
        FROM documents
        WHERE entity_name = 'PRODUCT' AND entity_id = $1 AND deleted_at IS NULL
        ORDER BY document_id DESC
        `,
        [productId]
    );

    if (!includeExpertReports) {
        return productDocsRes.rows;
    }

    const expertDocsRes = await pool.query(
        `
        SELECT d.document_id, d.entity_name, d.entity_id, d.document_type, d.document_link, d.created_at
        FROM documents d
        JOIN product_requests pr ON pr.product_request_id = d.entity_id
        WHERE d.entity_name = 'PRODUCT_REQUEST'
          AND pr.product_id = $1
          AND pr.deleted_at IS NULL
          AND pr.expert_decision = 'APPROVED'
          AND d.deleted_at IS NULL
        ORDER BY d.document_id DESC
        `,
        [productId]
    );

    return [...productDocsRes.rows, ...expertDocsRes.rows];
};

export const updateProduct = async (productId, updates) => {
    const allowedFields = ["category_id", "title", "brand", "serial_number", "description", "condition"];
    const setClauses = [];
    const values = [];

    for (const field of allowedFields) {
        if (Object.prototype.hasOwnProperty.call(updates, field)) {
            values.push(updates[field]);
            setClauses.push(`${field} = $${values.length}`);
        }
    }

    if (setClauses.length === 0) {
        return findById(productId);
    }

    values.push(productId);
    await pool.query(
        `
        UPDATE products
        SET ${setClauses.join(", ")}, updated_at = NOW()
        WHERE product_id = $${values.length} AND deleted_at IS NULL
        `,
        values
    );
    return findById(productId);
};

export const hasActiveAuctionForProduct = async (productId) => {
    const res = await pool.query(
        `
        SELECT a.auction_id
        FROM auctions a
        WHERE a.product_id = $1
          AND a.deleted_at IS NULL
          AND a.status IN ('DRAFT', 'UPCOMING', 'LIVE')
        LIMIT 1
        `,
        [productId]
    );
    return Boolean(res.rows[0]);
};

export const hasAnyAuctionForProduct = async (productId) => {
    const res = await pool.query(
        `
        SELECT a.auction_id
        FROM auctions a
        WHERE a.product_id = $1
          AND a.deleted_at IS NULL
        LIMIT 1
        `,
        [productId]
    );
    return Boolean(res.rows[0]);
};

export const softDeleteProduct = async (productId) => {
    const res = await pool.query(
        `
        UPDATE products
        SET listed = FALSE, deleted_at = NOW(), updated_at = NOW()
        WHERE product_id = $1 AND deleted_at IS NULL
        RETURNING product_id
        `,
        [productId]
    );
    return res.rows[0] || null;
};

export const findAllAdmin = async ({ status, category_id, listed, search, page = 1, limit = 20 }) => {

    const conditions = ["p.deleted_at IS NULL"];
    const values = [];

    if(status) {
        values.push(status);
        conditions.push(`p.status = $${values.length}`);
    }

    if (search) {
        values.push(`%${search}%`);
        const idx = values.length;
        conditions.push(`(p.title ILIKE $${idx} OR p.title ILIKE $${idx} OR u.username ILIKE $${idx})`);
    }
    
    const whereSql = `WHERE ${conditions.join(" AND ")}`;

    const offset = (page - 1) * limit;
    values.push(limit, offset);
    
    const listRes = await pool.query(
        `
        select p.product_id, p.user_id, p.title, p.brand, p.serial_number, c.category_name, p.status, p.listed, u.username AS seller_username, u.email AS seller_email
        from products p join categories c on c.category_id = p.category_id join users u on u.user_id = p.user_id
        ${whereSql}
        ORDER BY p.product_id DESC
        LIMIT $${values.length - 1} OFFSET $${values.length}
        `,
        values
    );

    // const conditions = ["p.deleted_at IS NULL"];
    // const values = [];

    // if (status) {
    //     values.push(status);
    //     conditions.push(`p.status = $${values.length}`);
    // }
    // if (category_id) {
    //     values.push(category_id);
    //     conditions.push(`p.category_id = $${values.length}`);
    // }
    // if (listed !== undefined) {
    //     values.push(listed);
    //     conditions.push(`p.listed = $${values.length}`);
    // }
    // if (search) {
    //     values.push(`%${search}%`);
    //     const idx = values.length;
    //     conditions.push(`(p.title ILIKE $${idx} OR COALESCE(p.brand, '') ILIKE $${idx} OR u.username ILIKE $${idx})`);
    // }

    // const whereSql = `WHERE ${conditions.join(" AND ")}`;
    // const countRes = await pool.query(
    //     `SELECT COUNT(*)::int AS total FROM products p JOIN users u ON u.user_id = p.user_id ${whereSql}`,
    //     values
    // );

    // const offset = (page - 1) * limit;
    // values.push(limit, offset);

    // const listRes = await pool.query(
    //     `
    //     SELECT ${PRODUCT_COLUMNS}, u.username AS seller_username, u.email AS seller_email
    //     FROM products p
    //     JOIN categories c ON c.category_id = p.category_id
    //     JOIN users u ON u.user_id = p.user_id
    //     ${whereSql}
    //     ORDER BY p.product_id DESC
    //     LIMIT $${values.length - 1} OFFSET $${values.length}
    //     `,
    //     values
    // );

    return { items: listRes.rows, page, limit };
};

export const unlistProductTx = async (productId, remarks) => {
    const client = await pool.connect();
    try {
        await client.query("BEGIN");
        const prodRes = await client.query(
            `
            UPDATE products
            SET listed = FALSE, remarks = $1, updated_at = NOW()
            WHERE product_id = $2 AND deleted_at IS NULL
            RETURNING *
            `,
            [remarks, productId]
        );
        const product = prodRes.rows[0];
        if (!product) {
            await client.query("ROLLBACK");
            return null;
        }
        await client.query("COMMIT");
        return product;
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
};

// ==================== Product Verification Requests ====================

export const createVerificationRequestTx = async ({
    productId,
    expertId,
    verificationToken,
    tokenExpiresAt,
}) => {
    const client = await pool.connect();
    try {
        await client.query("BEGIN");

        const reqRes = await client.query(
            `
            INSERT INTO product_requests (
                product_id, expert_id, verification_token, token_expires_at, expert_decision
            )
            VALUES ($1, $2, $3, $4, 'PENDING')
            RETURNING *
            `,
            [productId, expertId, verificationToken, tokenExpiresAt]
        );

        await client.query(
            `
            UPDATE products
            SET status = 'PENDING_THIRD_PARTY_VERIFICATION', updated_at = NOW()
            WHERE product_id = $1
            `,
            [productId]
        );

        await client.query("COMMIT");
        return reqRes.rows[0];
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
};

export const rollbackVerificationRequestTx = async (
    productRequestId,
    productId,
    previousStatus
) => {
    const client = await pool.connect();
    try {
        await client.query("BEGIN");

        await client.query(
            `DELETE FROM product_requests WHERE product_request_id = $1`,
            [productRequestId]
        );

        await client.query(
            `
            UPDATE products
            SET status = $1, updated_at = NOW()
            WHERE product_id = $2
            `,
            [previousStatus, productId]
        );

        await client.query("COMMIT");
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
};

export const findVerificationRequestsByProduct = async (productId) => {
    const res = await pool.query(
        `
        SELECT
            pr.product_request_id,
            pr.product_id,
            pr.expert_id,
            e.name AS expert_name,
            e.email AS expert_email,
            pr.token_expires_at,
            pr.token_used_at,
            pr.estimated_min_price,
            pr.estimated_max_price,
            pr.expert_decision,
            pr.remarks,
            pr.created_at,
            pr.updated_at
        FROM product_requests pr
        LEFT JOIN experts e ON e.expert_id = pr.expert_id
        WHERE pr.product_id = $1 AND pr.deleted_at IS NULL
        ORDER BY pr.product_request_id DESC
        `,
        [productId]
    );
    return res.rows;
};

export const findVerificationRequestById = async (requestId) => {
    const res = await pool.query(
        `
        SELECT
            pr.*,
            p.user_id AS seller_id,
            p.title AS product_title,
            p.status AS product_status,
            e.name AS expert_name,
            e.email AS expert_email
        FROM product_requests pr
        JOIN products p ON p.product_id = pr.product_id
        LEFT JOIN experts e ON e.expert_id = pr.expert_id
        WHERE pr.product_request_id = $1 AND pr.deleted_at IS NULL AND p.deleted_at IS NULL
        LIMIT 1
        `,
        [requestId]
    );
    return res.rows[0] || null;
};

export const findVerificationRequestByToken = async (token) => {
    const res = await pool.query(
        `
        SELECT
            pr.*,
            p.user_id AS seller_id,
            p.category_id,
            c.category_name,
            p.title,
            p.brand,
            p.serial_number,
            p.description,
            p.condition,
            p.status AS product_status,
            e.name AS expert_name,
            e.email AS expert_email
        FROM product_requests pr
        JOIN products p ON p.product_id = pr.product_id
        JOIN categories c ON c.category_id = p.category_id
        LEFT JOIN experts e ON e.expert_id = pr.expert_id
        WHERE pr.verification_token = $1 AND pr.deleted_at IS NULL AND p.deleted_at IS NULL
        LIMIT 1
        `,
        [token]
    );
    return res.rows[0] || null;
};

export const submitExpertDecisionTx = async ({
    productRequestId,
    productId,
    expertId,
    decision,
    estimatedMinPrice,
    estimatedMaxPrice,
    remarks,
    documents = [],
}) => {
    const client = await pool.connect();
    try {
        await client.query("BEGIN");

        const reqRes = await client.query(
            `
            UPDATE product_requests
            SET expert_decision = $1,
                estimated_min_price = $2,
                estimated_max_price = $3,
                remarks = $4,
                token_used_at = NOW(),
                updated_at = NOW()
            WHERE product_request_id = $5
            RETURNING *
            `,
            [
                decision,
                estimatedMinPrice ?? null,
                estimatedMaxPrice ?? null,
                remarks,
                productRequestId,
            ]
        );

        if (decision === "APPROVED") {
            await client.query(
                `
                UPDATE products
                SET status = 'APPROVED',
                    listed = TRUE,
                    remarks = NULL,
                    updated_at = NOW()
                WHERE product_id = $1
                `,
                [productId]
            );
        } else {
            await client.query(
                `
                UPDATE products
                SET status = 'REJECTED',
                    listed = FALSE,
                    remaining_resubmissions = GREATEST(0, remaining_resubmissions - 1),
                    remarks = $1,
                    updated_at = NOW()
                WHERE product_id = $2
                `,
                [remarks, productId]
            );
        }

        if (documents.length > 0 && expertId) {
            for (const doc of documents) {
                await client.query(
                    `
                    INSERT INTO documents (expert_id, entity_id, entity_name, document_type, document_link)
                    VALUES ($1, $2, 'PRODUCT_REQUEST', $3, $4)
                    `,
                    [expertId, productRequestId, doc.document_type, doc.document_link]
                );
            }
        }

        await client.query("COMMIT");
        return reqRes.rows[0];
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
};

export const findAllVerificationRequestsAdmin = async ({ decision, search, page = 1, limit = 20 }) => {
    const conditions = ["pr.deleted_at IS NULL", "p.deleted_at IS NULL"];
    const values = [];

    if (decision) {
        values.push(decision);
        conditions.push(`pr.expert_decision = $${values.length}`);
    }
    if (search) {
        values.push(`%${search}%`);
        const idx = values.length;
        conditions.push(`(p.title ILIKE $${idx} OR COALESCE(e.name, '') ILIKE $${idx})`);
    }

    const whereSql = `WHERE ${conditions.join(" AND ")}`;
    const countRes = await pool.query(
        `SELECT COUNT(*)::int AS total
         FROM product_requests pr
         JOIN products p ON p.product_id = pr.product_id
         LEFT JOIN experts e ON e.expert_id = pr.expert_id
         ${whereSql}`,
        values
    );

    const offset = (page - 1) * limit;
    values.push(limit, offset);

    const listRes = await pool.query(
        `
        SELECT
            pr.product_request_id,
            pr.product_id,
            pr.expert_id,
            pr.estimated_min_price,
            pr.estimated_max_price,
            pr.expert_decision,
            pr.remarks,
            pr.token_expires_at,
            pr.token_used_at,
            pr.created_at,
            pr.updated_at,
            p.title AS product_title,
            p.status AS product_status,
            p.user_id AS seller_id,
            e.name AS expert_name,
            e.email AS expert_email
        FROM product_requests pr
        JOIN products p ON p.product_id = pr.product_id
        LEFT JOIN experts e ON e.expert_id = pr.expert_id
        ${whereSql}
        ORDER BY pr.product_request_id DESC
        LIMIT $${values.length - 1} OFFSET $${values.length}
        `,
        values
    );

    return { items: listRes.rows, total: countRes.rows[0].total, page, limit };
};
