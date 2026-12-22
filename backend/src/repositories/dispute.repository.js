import pool from "../config/db.js";

export const findById = async (disputeId) => {
    const res = await pool.query(
        `
        SELECT
            d.*,
            raiser.username AS raiser_username,
            raiser.email AS raiser_email,
            resp.username AS respondent_username,
            resp.email AS respondent_email,
            res_user.username AS resolved_by_username
        FROM disputes d
        JOIN users raiser ON raiser.user_id = d.user_raised_by
        LEFT JOIN users resp ON resp.user_id = d.user_respondent_id
        LEFT JOIN users res_user ON res_user.user_id = d.resolved_by
        WHERE d.dispute_id = $1 AND d.deleted_at IS NULL
        LIMIT 1
        `,
        [disputeId]
    );
    return res.rows[0] || null;
};

export const findByUserId = async (userId) => {
    const res = await pool.query(
        `
        SELECT
            d.*,
            raiser.username AS raiser_username,
            resp.username AS respondent_username
        FROM disputes d
        JOIN users raiser ON raiser.user_id = d.user_raised_by
        LEFT JOIN users resp ON resp.user_id = d.user_respondent_id
        WHERE (d.user_raised_by = $1 OR d.user_respondent_id = $1)
          AND d.deleted_at IS NULL
        ORDER BY d.dispute_id DESC
        `,
        [userId]
    );
    return res.rows;
};

export const findAllAdmin = async ({ status, search, page = 1, limit = 20 } = {}) => {
    const conditions = ["d.deleted_at IS NULL"];
    const values = [];

    if (status) {
        values.push(status);
        conditions.push(`d.status = $${values.length}`);
    }
    if (search) {
        values.push(`%${search}%`);
        const idx = values.length;
        conditions.push(`(d.subject ILIKE $${idx} OR d.description ILIKE $${idx} OR raiser.username ILIKE $${idx})`);
    }

    const whereSql = `WHERE ${conditions.join(" AND ")}`;
    const countRes = await pool.query(
        `SELECT COUNT(*)::int AS total
         FROM disputes d
         JOIN users raiser ON raiser.user_id = d.user_raised_by
         ${whereSql}`,
        values
    );

    const offset = (page - 1) * limit;
    values.push(limit, offset);

    const listRes = await pool.query(
        `
        SELECT
            d.dispute_id, d.order_id, d.subject, d.description, d.status, d.updated_at,
            raiser.username AS raiser_username,
            resp.username AS respondent_username
        FROM disputes d
        join users raiser ON raiser.user_id = d.user_raised_by
        join users resp ON resp.user_id = d.user_respondent_id
        ${whereSql}
        ORDER BY d.dispute_id DESC
        LIMIT $${values.length - 1} OFFSET $${values.length}
        `,
        values
    );

    return { items: listRes.rows, total: countRes.rows[0].total, page, limit };
};

export const findMessages = async (disputeId) => {
    const res = await pool.query(
        `
        SELECT
            dm.*,
            u.username AS sender_username,
            u.role AS sender_role
        FROM dispute_messages dm
        JOIN users u ON u.user_id = dm.user_sender_id
        WHERE dm.dispute_id = $1
        ORDER BY dm.created_at ASC, dm.dispute_message_id ASC
        `,
        [disputeId]
    );
    return res.rows;
};

export const findEvidence = async (disputeId) => {
    const res = await pool.query(
        `
        SELECT document_id, user_id, document_type, document_link, created_at
        FROM documents
        WHERE entity_name = 'DISPUTE' AND entity_id = $1 AND deleted_at IS NULL
        ORDER BY document_id DESC
        `,
        [disputeId]
    );
    return res.rows;
};

export const addMessage = async (disputeId, senderId, message) => {
    const res = await pool.query(
        `
        INSERT INTO dispute_messages (dispute_id, user_sender_id, message)
        VALUES ($1, $2, $3)
        RETURNING *
        `,
        [disputeId, senderId, message]
    );
    return res.rows[0];
};
