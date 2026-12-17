import pool from "../config/db.js";

const SAFE_USER_COLUMNS = `
    user_id,
    username,
    legal_first_name,
    legal_last_name,
    mobile_no,
    email,
    date_of_birth,
    role,
    status,
    kyc_status,
    created_at,
    updated_at
`;

export const findByUsername = async (username) => {
    const query = `SELECT user_id FROM users WHERE username = $1 LIMIT 1`;
    const result = await pool.query(query, [username]);
    return result.rows[0] || null;
};

export const findByEmail = async (email) => {
    const query = `SELECT user_id FROM users WHERE email = $1 LIMIT 1`;
    const result = await pool.query(query, [email]);
    return result.rows[0] || null;
};

export const findByIdentifierWithPassword = async (identifier) => {
    const query = `
        SELECT ${SAFE_USER_COLUMNS}, password
        FROM users
        WHERE deleted_at IS NULL
          AND (email = $1 OR username = $1)
        LIMIT 1
    `;
    const result = await pool.query(query, [identifier]);
    return result.rows[0] || null;
};

export const findById = async (userId) => {
    const query = `
        SELECT ${SAFE_USER_COLUMNS}
        FROM users
        WHERE user_id = $1 AND deleted_at IS NULL
        LIMIT 1
    `;
    const result = await pool.query(query, [userId]);
    return result.rows[0] || null;
};

export const createUser = async (user) => {
    const query = `
        INSERT INTO users (
            username,
            legal_first_name,
            legal_last_name,
            mobile_no,
            email,
            password,
            date_of_birth,
            role
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, 'USER')
        RETURNING ${SAFE_USER_COLUMNS}
    `;

    const values = [
        user.username,
        user.legal_first_name,
        user.legal_last_name ?? null,
        user.mobile_no,
        user.email,
        user.password,
        user.date_of_birth ?? null,
    ];

    const result = await pool.query(query, values);
    return result.rows[0];
};

export const updateProfile = async (userId, updates) => {
    const allowedFields = ["username", "legal_first_name", "legal_last_name", "mobile_no", "date_of_birth"];
    const setClauses = [];
    const values = [];

    for (const field of allowedFields) {
        if (Object.prototype.hasOwnProperty.call(updates, field)) {
            values.push(updates[field]);
            setClauses.push(`${field} = $${values.length}`);
        }
    }

    if (setClauses.length === 0) {
        return findById(userId);
    }

    values.push(userId);
    const query = `
        UPDATE users
        SET ${setClauses.join(", ")}, updated_at = NOW()
        WHERE user_id = $${values.length} AND deleted_at IS NULL
        RETURNING ${SAFE_USER_COLUMNS}
    `;

    const result = await pool.query(query, values);
    return result.rows[0] || null;
};

export const getDashboardStats = async (userId) => {
    const query = `
        SELECT
            (SELECT COUNT(*)::int FROM products WHERE user_id = $1 AND deleted_at IS NULL) AS total_products,
            (SELECT COUNT(*)::int FROM products WHERE user_id = $1 AND deleted_at IS NULL AND status = 'APPROVED') AS approved_products,
            (SELECT COUNT(*)::int FROM products WHERE user_id = $1 AND deleted_at IS NULL AND status IN ('PENDING', 'PENDING_THIRD_PARTY_VERIFICATION', 'AWAITING_SELLER_ACCEPTANCE')) AS pending_products,
            (SELECT COUNT(*)::int FROM participants p JOIN auctions a ON a.auction_id = p.auction_id WHERE p.user_id = $1 AND a.deleted_at IS NULL AND p.status IN ('PENDING', 'ACTIVE') AND a.status IN ('UPCOMING', 'LIVE')) AS active_participations,
            (SELECT COUNT(*)::int FROM participants WHERE user_id = $1 AND status = 'WINNER') AS auctions_won,
            (SELECT COUNT(*)::int FROM bids b JOIN participants p ON p.participant_id = b.participant_id WHERE p.user_id = $1) AS total_bids,
            (SELECT COUNT(*)::int FROM orders o JOIN results r ON r.result_id = o.result_id JOIN participants p ON p.participant_id = r.participant_id WHERE p.user_id = $1) AS purchase_orders,
            (SELECT COUNT(*)::int FROM orders o JOIN results r ON r.result_id = o.result_id JOIN auctions a ON a.auction_id = r.auction_id JOIN product_requests pr ON pr.product_request_id = a.product_request_id JOIN products prod ON prod.product_id = pr.product_id WHERE prod.user_id = $1) AS sale_orders,
            (SELECT COUNT(*)::int FROM watchlists WHERE user_id = $1 AND deleted_at IS NULL) AS watchlist_count,
            (SELECT COUNT(*)::int FROM disputes WHERE (user_raised_by = $1 OR user_respondent_id = $1) AND deleted_at IS NULL AND status NOT IN ('RESOLVED', 'REJECTED')) AS open_disputes,
            (SELECT COUNT(*)::int FROM notifications WHERE user_id = $1 AND deleted_at IS NULL) AS notifications_count,
            (SELECT COUNT(*)::int FROM addresses WHERE user_id = $1) AS addresses_count
    `;

    const result = await pool.query(query, [userId]);
    return result.rows[0];
};

export const findBankDetailsByUserId = async (userId) => {
    const query = `
        SELECT kyc_id, user_id, account_holder_name, ifsc_code, remaining_resubmissions, updated_at
        FROM kycs
        WHERE user_id = $1 AND deleted_at IS NULL
        ORDER BY kyc_id DESC
        LIMIT 1
    `;
    const result = await pool.query(query, [userId]);
    return result.rows[0] || null;
};

export const upsertBankDetails = async (userId, { account_holder_name, ifsc_code }) => {
    const existing = await findBankDetailsByUserId(userId);
    if (existing) {
        const updateQuery = `
            UPDATE kycs
            SET account_holder_name = $1,
                ifsc_code = $2,
                updated_at = NOW()
            WHERE kyc_id = $3 AND deleted_at IS NULL
            RETURNING kyc_id, user_id, account_holder_name, ifsc_code, remaining_resubmissions, updated_at
        `;
        const updated = await pool.query(updateQuery, [account_holder_name, ifsc_code, existing.kyc_id]);
        return updated.rows[0];
    }

    const insertQuery = `
        INSERT INTO kycs (user_id, account_holder_name, ifsc_code)
        VALUES ($1, $2, $3)
        RETURNING kyc_id, user_id, account_holder_name, ifsc_code, remaining_resubmissions, updated_at
    `;
    const inserted = await pool.query(insertQuery, [userId, account_holder_name, ifsc_code]);
    return inserted.rows[0];
};
