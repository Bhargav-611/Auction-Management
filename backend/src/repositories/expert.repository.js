import pool from "../config/db.js";


export const findAvailableExperts = async (search) => {
    const conditions = ["is_available = TRUE", "deleted_at IS NULL"];
    const values = [];

    if (search) {
        values.push(`%${search}%`);
        const idx = values.length;
        conditions.push(`(name ilike $${idx})`);
    }

    const query = `
        select expert_id, name, email, mobile_no, is_available,
        from experts where ${conditions.join(" AND ")}
        ORDER BY name ASC
    `;
    const res = await pool.query(query, values);
    return res.rows;
};

export const findAllAdmin = async ({ is_available, include_deleted = false, search } = {}) => {
    const conditions = [];
    const values = [];
    
    if(!include_deleted) {
        conditions.push('deleted_at is null');
    }

    if(is_available != undefined) {
        values.push(is_available);
        conditions.push(`is_available = $${values.length}`);
    }

    if(search) {
        values.push(`%${search}%`);
        const i = values.length;
        conditions.push(`(name ilike $${i} or email ilike $${i} or mobile_no ilike $${i})`)
    }

    const whereSql = conditions.length > 0 ? `where ${conditions.join(" and ")}` : ``; 
    const query = ` select expert_id, name, email, mobile_no, is_available, deleted_at from experts ${whereSql} ORDER BY expert_id DESC`;

    const result = await pool.query(query, values);
    return result.rows;

    // const conditions = [];
    // const values = [];

    // if (!include_deleted) {
    //     conditions.push("deleted_at IS NULL");
    // }

    // if (is_available !== undefined) {
    //     values.push(is_available);
    //     conditions.push(`is_available = $${values.length}`);
    // }

    // if (search) {
    //     values.push(`%${search}%`);
    //     const idx = values.length;
    //     conditions.push(`(name ILIKE $${idx} OR email ILIKE $${idx} OR mobile_no ILIKE $${idx})`);
    // }

    // const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
    // const query = `
    //     SELECT ${EXPERT_COLUMNS}, deleted_at
    //     FROM experts
    //     ${whereSql}
    //     ORDER BY expert_id DESC
    // `;
    // const res = await pool.query(query, values);
    // return res.rows;
};

export const findById = async (expertId) => {
    const query = `
        select expert_id, name, email, mobile_no, is_available,
        from experts where expert_id = $1 AND deleted_at IS NULL
        LIMIT 1
    `;
    const res = await pool.query(query, [expertId]);
    return res.rows[0] || null;
};

export const findByEmail = async (email) => {
    const query = `
        select expert_id, name, email, mobile_no, is_available, , deleted_at
        from experts
        where LOWER(email) = LOWER($1)
        LIMIT 1
    `;
    const res = await pool.query(query, [email]);
    return res.rows[0] || null;
};

export const createExpert = async ({ name, email, mobile_no, is_available = true }) => {
    const query = `
        INSERT INTO experts (name, email, mobile_no, is_available)
        VALUES ($1, $2, $3, $4)
        RETURNING ${EXPERT_COLUMNS}
    `;
    const res = await pool.query(query, [name, email, mobile_no, is_available]);
    return res.rows[0];
};

export const updateExpert = async (expertId, updates) => {
    const allowedFields = ["name", "email", "mobile_no", "is_available"];
    const setClauses = [];
    const values = [];

    for (const field of allowedFields) {
        if (Object.prototype.hasOwnProperty.call(updates, field)) {
            values.push(updates[field]);
            setClauses.push(`${field} = $${values.length}`);
        }
    }

    if (setClauses.length === 0) {
        return findById(expertId);
    }

    values.push(expertId);
    const query = `
        UPDATE experts
        SET ${setClauses.join(", ")}, updated_at = NOW()
        WHERE expert_id = $${values.length} AND deleted_at IS NULL
        RETURNING ${EXPERT_COLUMNS}
    `;
    const res = await pool.query(query, values);
    return res.rows[0] || null;
};

export const deactivateExpert = async (expertId) => {
    const query = `
        UPDATE experts
        SET is_available = FALSE, deleted_at = NOW(), updated_at = NOW()
        WHERE expert_id = $1 AND deleted_at IS NULL
        RETURNING expert_id, name, email, is_available, deleted_at
    `;
    const res = await pool.query(query, [expertId]);
    return res.rows[0] || null;
};

export const activateExpert = async (expertId) => {
    const query = `update experts set is_available = TRUE, updated_at = NOW(), deleted_at = null
                    where expert_id = $1 and deleted_at is not null
                    RETURNING expert_id, name, email, is_available, deleted_at`;
    const res = await pool.query(query, [expertId]);
    return res.rows[0] || null;
};