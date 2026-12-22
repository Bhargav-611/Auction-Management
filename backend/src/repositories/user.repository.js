import pool from "../config/db.js";

const SAFE_USER_COLUMNS = `
    user_id,
    username,
    legal_first_name,
    legal_last_name,
    mobile_no,
    email,
    role,
    status,
    kyc_status
`;

export const findByUsername = async (username) => {
    const result = await pool.query(`SELECT user_id from users where username = $1 limit 1`, [username]);
    return result.rows[0] || null;
};

export const findByEmail = async (email) => {
    const result = await pool.query(`select user_id from users where email = $1 limit 1`, [email]);
    return result.rows[0] || null;
};

export const findByIdentifierWithPassword = async (identifier) => {
    const query = `
        SELECT user_id, username, email, status, role, password from users where (email = $1 OR username = $1) and deleted_at is null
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
    const allowedFields = ["legal_first_name", "legal_last_name", "mobile_no", "date_of_birth"];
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
        (SELECT COUNT(*)::int FROM participants p JOIN auctions a ON a.auction_id = p.auction_id WHERE p.user_id = $1 AND a.deleted_at IS NULL AND p.status IN ('PENDING', 'ACTIVE') AND a.status IN ('UPCOMING', 'LIVE')) AS active_participations,
        (SELECT COUNT(*)::int FROM participants WHERE user_id = $1 AND status = 'WINNER') AS auctions_won,
        (select coalesce(sum(
            case 
                when transaction_type IN (
                    'SECURITY_DEPOSIT',
                    'ENTRY_FEE',
                    'FINAL_PAYMENT'
                ) then amount
                when transaction_type IN ( 
                    'REFUND'
                    ) then -amount
                else 0
            end
        ),0)::numeric(14,2) from transactions t where t.user_id = $1 and t.status = 'SUCCESS') as total_spend ,
        
        (SELECT COUNT(*)::int FROM orders o JOIN results r ON r.result_id = o.result_id JOIN participants p ON p.participant_id = r.participant_id WHERE p.user_id = $1) AS purchase_orders,
        (SELECT COUNT(*)::int FROM products WHERE user_id = $1 AND deleted_at IS NULL) AS total_products,
        (SELECT COUNT(*)::int FROM results r join auctions a on r.auction_id = a.auction_id join products prod on a.product_id = prod.product_id where prod.user_id = $1 and r.result_status = 'SOLD') AS sale_orders,
        (SELECT COUNT(*)::int FROM watchlists WHERE user_id = $1 AND deleted_at IS NULL) AS watchlist_count,
        (SELECT COUNT(*)::int FROM disputes WHERE (user_raised_by = $1 OR user_respondent_id = $1) AND deleted_at IS NULL AND status NOT IN ('RESOLVED', 'REJECTED')) AS open_disputes,
        (select coalesce(sum(amount), 0)::numeric(14,2) from transactions where user_id = $1 and transaction_type = 'SETTLEMENT' and status = 'SUCCESS') as total_earning

    `;

    const result = await pool.query(query, [userId]);
    return result.rows[0];
};

export const findBankDetailsByUserId = async (userId) => {
    const query = `
        SELECT kyc_id, user_id, account_holder_name, ifsc_code, remaining_resubmissions
        FROM kycs
        WHERE user_id = $1 AND deleted_at IS NULL
        ORDER BY kyc_id DESC
        LIMIT 1
    `;
    const result = await pool.query(query, [userId]);
    return result.rows[0] || null;
};
