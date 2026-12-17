import pool from "../config/db.js";

const CATEGORY_COLUMNS = `
    category_id,
    category_name,
    commission_percentage,
    is_active,
    created_at,
    updated_at
`;

export const findActiveCategories = async (search) => {
    const conditions = ["is_active = TRUE", "deleted_at IS NULL"];
    const values = [];

    if (search) {
        values.push(`%${search}%`);
        conditions.push(`category_name ILIKE $${values.length}`);
    }

    const query = `
        SELECT ${CATEGORY_COLUMNS}
        FROM categories
        WHERE ${conditions.join(" AND ")}
        ORDER BY category_name ASC
    `;
    const res = await pool.query(query, values);
    return res.rows;
};

export const findById = async (categoryId) => {
    const query = `
        SELECT ${CATEGORY_COLUMNS}
        FROM categories
        WHERE category_id = $1 AND deleted_at IS NULL
        LIMIT 1
    `;
    const res = await pool.query(query, [categoryId]);
    return res.rows[0] || null;
};

export const findByName = async (categoryName) => {
    const query = `
        SELECT ${CATEGORY_COLUMNS}, deleted_at
        FROM categories
        WHERE LOWER(category_name) = LOWER($1)
        LIMIT 1
    `;
    const res = await pool.query(query, [categoryName]);
    return res.rows[0] || null;
};

export const createCategory = async ({ category_name, commission_percentage = null, is_active = true }) => {
    const query = `
        INSERT INTO categories (category_name, commission_percentage, is_active)
        VALUES ($1, $2, $3)
        RETURNING ${CATEGORY_COLUMNS}
    `;
    const res = await pool.query(query, [category_name, commission_percentage, is_active]);
    return res.rows[0];
};

export const updateCategory = async (categoryId, updates) => {
    const allowedFields = ["category_name", "commission_percentage", "is_active"];
    const setClauses = [];
    const values = [];

    for (const field of allowedFields) {
        if (Object.prototype.hasOwnProperty.call(updates, field)) {
            values.push(updates[field]);
            setClauses.push(`${field} = $${values.length}`);
        }
    }

    if (setClauses.length === 0) {
        return findById(categoryId);
    }

    values.push(categoryId);
    const query = `
        UPDATE categories
        SET ${setClauses.join(", ")}, updated_at = NOW()
        WHERE category_id = $${values.length} AND deleted_at IS NULL
        RETURNING ${CATEGORY_COLUMNS}
    `;
    const res = await pool.query(query, values);
    return res.rows[0] || null;
};

export const softDeleteCategory = async (categoryId) => {
    const query = `
        UPDATE categories
        SET is_active = FALSE, deleted_at = NOW(), updated_at = NOW()
        WHERE category_id = $1 AND deleted_at IS NULL
        RETURNING category_id, category_name, is_active, deleted_at
    `;
    const res = await pool.query(query, [categoryId]);
    return res.rows[0] || null;
};
