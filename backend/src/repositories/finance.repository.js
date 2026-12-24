import pool from "../config/db.js";

export const findTransactionById = async (transactionId) => {
    const res = await pool.query(
        `
        select t.transaction_id, t.user_id, t.order_id, t.transaction_type, t.amount, t.payment_method, t.status, t.completed_at, u.username, u.email
        from transactions t 
        join users u ON u.user_id = t.user_id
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
        select t.transaction_id, t.order_id, t.transaction_type, t.amount, t.payment_method, t.status, t.completed_at, p.title as product_title
        from transactions t 
        join auctions a on t.auction_id = a.auction_id
        join products p on a.product_id = p.product_id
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

    const offset = (page - 1) * limit;
    values.push(limit, offset);

    const listRes = await pool.query(
        `
        select t.transaction_id, t.user_id, t.order_id, t.transaction_type, t.amount, t.payment_method, t.status, t.completed_at, u.username, u.email
        from transactions t
        join users u ON u.user_id = t.user_id
        ${whereSql}
        ORDER BY t.transaction_id DESC
        LIMIT $${values.length - 1} OFFSET $${values.length}
        `,
        values
    );
    return { items: listRes.rows, page, limit };
};

export const findOrderById = async (orderId) => {
    const res = await pool.query(
        `
        SELECT
            o.order_id, o.result_id, o.address_id, o.order_amount, o.commission_amount, o.net_seller_payout, o.courier_name, o.tracking_number, o.dispatch_date, o.delivery_date, o.settlement_status, o.order_status, o.created_at, o.updated_at,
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
            from orders o
            join results r on o.result_id = r.result_id
            join participants buyer on buyer.participant_id = r.participant_id
            join users bu on bu.user_id = buyer.user_id
            join auctions a on r.auction_id = a.auction_id  
            join products prod on prod.product_id = a.product_id
            join users su on su.user_id = prod.user_id
            join addresses addr on addr.address_id = o.address_id
            where order_id = $1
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
            o.order_id, o.result_id, o.address_id, o.order_amount, o.commission_amount, o.net_seller_payout, o.courier_name, o.tracking_number, o.dispatch_date, o.delivery_date, o.settlement_status, o.order_status, o.created_at, o.updated_at, o.created_at,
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
        from orders o
        join results r ON r.result_id = o.result_id
        join participants buyer ON buyer.participant_id = r.participant_id
        join auctions a ON a.auction_id = r.auction_id
        join products prod ON prod.product_id = a.product_id
        join addresses addr ON addr.address_id = o.address_id
        where ${filterCol}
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
        select o.order_id, o.created_at, prod.title AS product_title, buyer.user_id AS buyer_id, bu.username AS buyer_username, prod.user_id AS seller_id, su.username AS seller_username,  o.order_amount, o.commission_amount, o.net_seller_payout, 
          o.courier_name, o.tracking_number, o.settlement_status, o.order_status, r.payment_status AS winner_payment_status
          from orders o
        join results r 
        on r.result_id = o.result_id
        join participants buyer 
        on buyer.participant_id = r.participant_id
        join users bu
        on bu.user_id = buyer.user_id
        join auctions a
        on a.auction_id = r.auction_id
        join products prod
        on prod.product_id = a.product_id
        join users su
        on su.user_id = prod.user_id
        ${whereSql}
        ORDER BY o.order_id DESC
        LIMIT $${values.length - 1} OFFSET $${values.length}
        `,
        values
    );
    return { items: listRes.rows, total: countRes.rows[0].total, page, limit };
};
