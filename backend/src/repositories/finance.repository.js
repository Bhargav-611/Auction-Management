import pool from "../config/db.js";

export const findTransactionById = async (transactionId) => {
    const res = await pool.query(
        `
        SELECT t.*, u.username, u.email
        FROM transactions t
        JOIN users u ON u.user_id = t.user_id
        WHERE t.transaction_id = $1
        LIMIT 1
        `,
        [transactionId]
    );
    return res.rows[0] || null;
};

export const findUserTransactions = async (userId, { types = null, excludeTypes = null } = {}) => {
    const conditions = ["t.user_id = $1"];
    const values = [userId];

    if (types && types.length > 0) {
        values.push(types);
        conditions.push(`t.transaction_type = ANY($${values.length}::text[])`);
    }
    if (excludeTypes && excludeTypes.length > 0) {
        values.push(excludeTypes);
        conditions.push(`t.transaction_type <> ALL($${values.length}::text[])`);
    }

    const res = await pool.query(
        `
        SELECT t.*, p.title AS product_title
        FROM transactions t
        LEFT JOIN auctions a ON a.auction_id = t.auction_id
        LEFT JOIN product_requests pr ON pr.product_request_id = a.product_request_id
        LEFT JOIN products p ON p.product_id = pr.product_id
        WHERE ${conditions.join(" AND ")}
        ORDER BY t.transaction_id DESC
        `,
        values
    );
    return res.rows;
};

export const findAdminTransactions = async ({ types = null, excludeTypes = null, status, page = 1, limit = 20 } = {}) => {
    const conditions = [];
    const values = [];

    if (types && types.length > 0) {
        values.push(types);
        conditions.push(`t.transaction_type = ANY($${values.length}::text[])`);
    }
    if (excludeTypes && excludeTypes.length > 0) {
        values.push(excludeTypes);
        conditions.push(`t.transaction_type <> ALL($${values.length}::text[])`);
    }
    if (status) {
        values.push(status);
        conditions.push(`t.status = $${values.length}`);
    }

    const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
    const countRes = await pool.query(
        `SELECT COUNT(*)::int AS total FROM transactions t ${whereSql}`,
        values
    );

    const offset = (page - 1) * limit;
    values.push(limit, offset);

    const listRes = await pool.query(
        `
        SELECT t.*, u.username, u.email
        FROM transactions t
        JOIN users u ON u.user_id = t.user_id
        ${whereSql}
        ORDER BY t.transaction_id DESC
        LIMIT $${values.length - 1} OFFSET $${values.length}
        `,
        values
    );
    return { items: listRes.rows, total: countRes.rows[0].total, page, limit };
};

export const findOrderById = async (orderId) => {
    const res = await pool.query(
        `
        SELECT
            o.*,
            r.auction_id,
            r.participant_id,
            r.sale_price,
            r.payment_deadline,
            r.payment_status AS winner_payment_status,
            r.sale_method,
            r.result_status,
            buyer.user_id AS buyer_id,
            buyer.deposit_amount,
            bu.username AS buyer_username,
            bu.email AS buyer_email,
            prod.product_id,
            prod.title AS product_title,
            prod.user_id AS seller_id,
            su.username AS seller_username,
            su.email AS seller_email,
            addr.address_line,
            addr.city,
            addr.state,
            addr.country,
            addr.pincode
        FROM orders o
        JOIN results r ON r.result_id = o.result_id
        JOIN participants buyer ON buyer.participant_id = r.participant_id
        JOIN users bu ON bu.user_id = buyer.user_id
        JOIN auctions a ON a.auction_id = r.auction_id
        JOIN product_requests pr ON pr.product_request_id = a.product_request_id
        JOIN products prod ON prod.product_id = pr.product_id
        JOIN users su ON su.user_id = prod.user_id
        JOIN addresses addr ON addr.address_id = o.address_id
        WHERE o.order_id = $1
        LIMIT 1
        `,
        [orderId]
    );
    return res.rows[0] || null;
};

export const findOrdersByUser = async (userId, type = "purchase") => {
    const filterCol = type === "sale" ? "prod.user_id = $1" : "buyer.user_id = $1";
    const res = await pool.query(
        `
        SELECT
            o.*,
            r.auction_id,
            r.payment_status AS winner_payment_status,
            r.sale_method,
            buyer.user_id AS buyer_id,
            buyer.deposit_amount,
            prod.title AS product_title,
            prod.user_id AS seller_id,
            addr.address_line,
            addr.city,
            addr.state,
            addr.pincode
        FROM orders o
        JOIN results r ON r.result_id = o.result_id
        JOIN participants buyer ON buyer.participant_id = r.participant_id
        JOIN auctions a ON a.auction_id = r.auction_id
        JOIN product_requests pr ON pr.product_request_id = a.product_request_id
        JOIN products prod ON prod.product_id = pr.product_id
        JOIN addresses addr ON addr.address_id = o.address_id
        WHERE ${filterCol}
        ORDER BY o.order_id DESC
        `,
        [userId]
    );
    return res.rows;
};

export const findAdminOrders = async ({ order_status, settlement_status, page = 1, limit = 20 } = {}) => {
    const conditions = [];
    const values = [];

    if (order_status) {
        values.push(order_status);
        conditions.push(`o.order_status = $${values.length}`);
    }
    if (settlement_status) {
        values.push(settlement_status);
        conditions.push(`o.settlement_status = $${values.length}`);
    }

    const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
    const countRes = await pool.query(
        `SELECT COUNT(*)::int AS total FROM orders o ${whereSql}`,
        values
    );

    const offset = (page - 1) * limit;
    values.push(limit, offset);

    const listRes = await pool.query(
        `
        SELECT
            o.*,
            r.auction_id,
            r.payment_status AS winner_payment_status,
            buyer.user_id AS buyer_id,
            bu.username AS buyer_username,
            prod.user_id AS seller_id,
            su.username AS seller_username,
            prod.title AS product_title
        FROM orders o
        JOIN results r ON r.result_id = o.result_id
        JOIN participants buyer ON buyer.participant_id = r.participant_id
        JOIN users bu ON bu.user_id = buyer.user_id
        JOIN auctions a ON a.auction_id = r.auction_id
        JOIN product_requests pr ON pr.product_request_id = a.product_request_id
        JOIN products prod ON prod.product_id = pr.product_id
        JOIN users su ON su.user_id = prod.user_id
        ${whereSql}
        ORDER BY o.order_id DESC
        LIMIT $${values.length - 1} OFFSET $${values.length}
        `,
        values
    );
    return { items: listRes.rows, total: countRes.rows[0].total, page, limit };
};
