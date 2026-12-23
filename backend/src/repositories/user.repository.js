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
                select 
                count(*) filter (where p.status = 'ACTIVE' and p.user_id = $1) as active_participations,
                count(*) filter (where p.status = 'WINNER' and p.user_id = $1) as auctions_won,
                coalesce(sum(
                    case 
                        when t.user_id = $1 and
                            t.status = 'SUCCESS' and
                            transaction_type IN (
                            'SECURITY_DEPOSIT',
                            'ENTRY_FEE',
                            'FINAL_PAYMENT'
                        ) then t.amount
                        when t.user_id = $1 and
                            t.status = 'SUCCESS' and
                            transaction_type IN ( 
                            'REFUND'
                            ) then -t.amount
                        else 0
                    end
                ),0) as total_spend,
                count(*) filter (where buyer.user_id = $1 and o.order_status = 'DELIVERED') as purchase_orders,
                count(*) filter (where bprod.user_id = $1 and bprod.deleted_at is null) as total_products,
                count(*) filter (where sprod.user_id = $1 and r.result_status = 'SOLD') as sale_orders,
                count(*) filter (where (d.user_raised_by = $1 or 
                                        d.user_respondent_id = $1) and 
                                        d.status not in ('RESOLVED', 'REJECTED') and 
                                        d.deleted_at is null)							as open_disputes,
                coalesce(sum(t.amount) filter (where t.user_id = $1 and t.transaction_type = 'SETTLEMENT' and t.status = 'SUCCESS'), 0) as total_earning 
        from participants p
        full outer join transactions t on false
        full outer join orders o on false
        left join results r on o.result_id = r.result_id
        left join participants buyer on buyer.participant_id = r.participant_id
        full outer join products bprod on false
        left join auctions a on a.auction_id = r.auction_id
        left join products sprod on sprod.product_id = a.product_id 
        full outer join disputes d on false

    `;

    const result = await pool.query(query, [userId]);
    return result.rows[0];
};

export const findBankDetailsByUserId = async (userId) => {
    const query = `
        select kyc_id, user_id, account_holder_name, ifsc_code, remaining_resubmissions
        from kycs
        where user_id = $1 and deleted_at IS NULL
        order by kyc_id desc
        LIMIT 1
    `;
    const result = await pool.query(query, [userId]);
    return result.rows[0] || null;
};
