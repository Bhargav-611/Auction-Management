import pool from "../config/db.js";

const ADDRESS_COLUMNS = `
    address_id,
    user_id,
    address_line,
    city,
    state,
    country,
    pincode
`;

export const findByUserId = async (userId) => {
    const query = `
        SELECT ${ADDRESS_COLUMNS}
        FROM addresses
        WHERE user_id = $1
        ORDER BY address_id DESC
    `;
    const result = await pool.query(query, [userId]);
    return result.rows;
};

export const findById = async (addressId) => {
    const query = `
        SELECT ${ADDRESS_COLUMNS}
        FROM addresses
        WHERE address_id = $1
        LIMIT 1
    `;
    const result = await pool.query(query, [addressId]);
    return result.rows[0] || null;
};

export const createAddress = async (userId, data) => {
    const query = `
        INSERT INTO addresses (user_id, address_line, city, state, country, pincode)
        VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING ${ADDRESS_COLUMNS}
    `;
    const values = [
        userId,
        data.address_line,
        data.city,
        data.state,
        data.country || "India",
        data.pincode,
    ];
    const result = await pool.query(query, values);
    return result.rows[0];
};

export const updateAddress = async (addressId, updates) => {
    const allowedFields = ["address_line", "city", "state", "country", "pincode"];
    const setClauses = [];
    const values = [];

    for (const field of allowedFields) {
        if (Object.prototype.hasOwnProperty.call(updates, field)) {
            values.push(updates[field]);
            setClauses.push(`${field} = $${values.length}`);
        }
    }

    if (setClauses.length === 0) {
        return findById(addressId);
    }

    values.push(addressId);
    const query = `
        UPDATE addresses
        SET ${setClauses.join(", ")}
        WHERE address_id = $${values.length}
        RETURNING ${ADDRESS_COLUMNS}
    `;

    const result = await pool.query(query, values);
    return result.rows[0] || null;
};

export const deleteAddress = async (addressId) => {
    const query = `
        DELETE FROM addresses
        WHERE address_id = $1
        RETURNING address_id
    `;
    const result = await pool.query(query, [addressId]);
    return result.rows[0] || null;
};
