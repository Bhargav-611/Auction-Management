import pool from "../config/db.js";

const DOCUMENT_COLUMNS = `
    document_id,
    user_id,
    expert_id,
    entity_id,
    entity_name,
    document_type,
    document_link,
    created_at,
    updated_at
`;

export const createDocument = async ({
    user_id = null,
    expert_id = null,
    entity_id,
    entity_name,
    document_type,
    document_link,
}) => {
    const query = `
        INSERT INTO documents (user_id, expert_id, entity_id, entity_name, document_type, document_link)
        VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING ${DOCUMENT_COLUMNS}
    `;
    const res = await pool.query(query, [
        user_id,
        expert_id,
        entity_id,
        entity_name,
        document_type,
        document_link,
    ]);
    return res.rows[0];
};

export const findById = async (documentId) => {
    const query = `
        SELECT ${DOCUMENT_COLUMNS}
        FROM documents
        WHERE document_id = $1 AND deleted_at IS NULL
        LIMIT 1
    `;
    const res = await pool.query(query, [documentId]);
    return res.rows[0] || null;
};

export const findByEntity = async (entityName, entityId) => {
    const query = `
        SELECT ${DOCUMENT_COLUMNS}
        FROM documents
        WHERE entity_name = $1 AND entity_id = $2 AND deleted_at IS NULL
        ORDER BY document_id DESC
    `;
    const res = await pool.query(query, [entityName, entityId]);
    return res.rows;
};

export const findByEntityAndType = async (entityName, entityId, documentType) => {
    const query = `
        SELECT ${DOCUMENT_COLUMNS}
        FROM documents
        WHERE entity_name = $1
          AND entity_id = $2
          AND document_type = $3
          AND deleted_at IS NULL
        LIMIT 1
    `;
    const res = await pool.query(query, [entityName, entityId, documentType]);
    return res.rows[0] || null;
};

export const softDeleteById = async (documentId) => {
    const query = `
        UPDATE documents
        SET deleted_at = NOW(), updated_at = NOW()
        WHERE document_id = $1 AND deleted_at IS NULL
        RETURNING document_id
    `;
    const res = await pool.query(query, [documentId]);
    return res.rows[0] || null;
};

export const getEntityAuthorizedUserIds = async (entityName, entityId) => {
    switch (entityName) {
        case "USER": {
            const res = await pool.query(
                "SELECT user_id FROM users WHERE user_id = $1 AND deleted_at IS NULL LIMIT 1",
                [entityId]
            );
            return res.rows[0] ? [res.rows[0].user_id] : null;
        }
        case "KYC": {
            const res = await pool.query(
                "SELECT user_id FROM kycs WHERE kyc_id = $1 AND deleted_at IS NULL LIMIT 1",
                [entityId]
            );
            return res.rows[0] ? [res.rows[0].user_id] : null;
        }
        case "PRODUCT": {
            const res = await pool.query(
                `SELECT p.user_id AS seller_id,
                        part.user_id AS winner_id
                 FROM products p
                 LEFT JOIN auctions a ON a.product_id = p.product_id AND a.deleted_at IS NULL
                 LEFT JOIN results r ON r.auction_id = a.auction_id AND r.result_status = 'SOLD'
                 LEFT JOIN participants part ON part.participant_id = r.participant_id
                 WHERE p.product_id = $1 AND p.deleted_at IS NULL`,
                [entityId]
            );
            if (!res.rows[0]) return null;
            const ids = new Set();
            for (const row of res.rows) {
                if (row.seller_id) ids.add(row.seller_id);
                if (row.winner_id) ids.add(row.winner_id);
            }
            return [...ids];
        }
        case "PRODUCT_REQUEST": {
            const res = await pool.query(
                `SELECT p.user_id AS seller_id,
                        part.user_id AS winner_id
                 FROM product_requests pr
                 JOIN products p ON p.product_id = pr.product_id
                 LEFT JOIN auctions a ON a.product_id = p.product_id AND a.deleted_at IS NULL
                 LEFT JOIN results r ON r.auction_id = a.auction_id AND r.result_status = 'SOLD'
                 LEFT JOIN participants part ON part.participant_id = r.participant_id
                 WHERE pr.product_request_id = $1 AND pr.deleted_at IS NULL AND p.deleted_at IS NULL`,
                [entityId]
            );
            if (!res.rows[0]) return null;
            const ids = new Set();
            for (const row of res.rows) {
                if (row.seller_id) ids.add(row.seller_id);
                if (row.winner_id) ids.add(row.winner_id);
            }
            return [...ids];
        }
        case "ORDER": {
            const res = await pool.query(
                `SELECT buyer.user_id AS buyer_id, seller.user_id AS seller_id
                 FROM orders o
                 JOIN results r ON r.result_id = o.result_id
                 LEFT JOIN participants buyer ON buyer.participant_id = r.participant_id
                 JOIN auctions a ON a.auction_id = r.auction_id
                 JOIN products seller ON seller.product_id = a.product_id
                 WHERE o.order_id = $1
                 LIMIT 1`,
                [entityId]
            );
            if (!res.rows[0]) return null;
            return [res.rows[0].buyer_id, res.rows[0].seller_id].filter(Boolean);
        }
        case "TRANSACTION":
        case "INVOICE": {
            const res = await pool.query(
                "SELECT user_id FROM transactions WHERE transaction_id = $1 LIMIT 1",
                [entityId]
            );
            return res.rows[0] ? [res.rows[0].user_id] : null;
        }
        case "DISPUTE": {
            const res = await pool.query(
                `SELECT user_raised_by, user_respondent_id
                 FROM disputes
                 WHERE dispute_id = $1 AND deleted_at IS NULL
                 LIMIT 1`,
                [entityId]
            );
            if (!res.rows[0]) return null;
            return [res.rows[0].user_raised_by, res.rows[0].user_respondent_id].filter(Boolean);
        }
        default:
            return null;
    }
};
