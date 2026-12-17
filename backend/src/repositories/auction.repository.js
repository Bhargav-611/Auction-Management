import pool from "../config/db.js";

export const findPublicAuctions = async ({ status, category_id, auction_type, search, page = 1, limit = 20 }) => {
    const conditions = ["a.deleted_at IS NULL", "p.deleted_at IS NULL"];
    const values = [];

    if (status) {
        values.push(status);
        conditions.push(`a.status = $${values.length}`);
    } else {
        conditions.push("a.status IN ('UPCOMING', 'LIVE')");
    }

    if (category_id) {
        values.push(category_id);
        conditions.push(`p.category_id = $${values.length}`);
    }
    if (auction_type) {
        values.push(auction_type);
        conditions.push(`a.auction_type = $${values.length}`);
    }
    if (search) {
        values.push(`%${search}%`);
        const idx = values.length;
        conditions.push(`(p.title ILIKE $${idx} OR COALESCE(p.brand, '') ILIKE $${idx} OR c.category_name ILIKE $${idx})`);
    }

    const whereSql = `WHERE ${conditions.join(" AND ")}`;
    const countRes = await pool.query(
        `SELECT COUNT(*)::int AS total
         FROM auctions a
         JOIN product_requests pr ON pr.product_request_id = a.product_request_id
         JOIN products p ON p.product_id = pr.product_id
         JOIN categories c ON c.category_id = p.category_id
         ${whereSql}`,
        values
    );

    const offset = (page - 1) * limit;
    values.push(limit, offset);

    const listRes = await pool.query(
        `
        SELECT
            a.auction_id,
            a.auction_type,
            a.base_price,
            a.minimum_bid_increment,
            a.start_time,
            a.end_time,
            a.proxy_bidding_enabled,
            a.buy_now_enabled,
            a.buy_now_price,
            a.anti_sniping_enabled,
            a.security_deposit_percentage,
            a.entry_fee,
            a.status,
            p.product_id,
            p.title,
            p.brand,
            p.condition,
            c.category_id,
            c.category_name,
            pr.estimated_min_price,
            pr.estimated_max_price,
            (SELECT COUNT(*)::int FROM participants part WHERE part.auction_id = a.auction_id AND part.status IN ('ACTIVE', 'WINNER', 'LOST')) AS participant_count,
            CASE WHEN a.auction_type = 'Open-bid'
                THEN COALESCE((SELECT MAX(b.bid_amount) FROM bids b WHERE b.auction_id = a.auction_id), a.base_price)
                ELSE NULL
            END AS current_highest_bid
        FROM auctions a
        JOIN product_requests pr ON pr.product_request_id = a.product_request_id
        JOIN products p ON p.product_id = pr.product_id
        JOIN categories c ON c.category_id = p.category_id
        ${whereSql}
        ORDER BY CASE a.status WHEN 'LIVE' THEN 0 WHEN 'UPCOMING' THEN 1 ELSE 2 END, a.start_time ASC
        LIMIT $${values.length - 1} OFFSET $${values.length}
        `,
        values
    );

    return { items: listRes.rows, total: countRes.rows[0].total, page, limit };
};

export const findPastSales = async ({ category_id, search, page = 1, limit = 20 }) => {
    const conditions = ["r.result_status = 'SOLD'", "a.deleted_at IS NULL", "p.deleted_at IS NULL"];
    const values = [];

    if (category_id) {
        values.push(category_id);
        conditions.push(`p.category_id = $${values.length}`);
    }
    if (search) {
        values.push(`%${search}%`);
        const idx = values.length;
        conditions.push(`(p.title ILIKE $${idx} OR COALESCE(p.brand, '') ILIKE $${idx} OR c.category_name ILIKE $${idx})`);
    }

    const whereSql = `WHERE ${conditions.join(" AND ")}`;
    const countRes = await pool.query(
        `SELECT COUNT(*)::int AS total
         FROM results r
         JOIN auctions a ON a.auction_id = r.auction_id
         JOIN product_requests pr ON pr.product_request_id = a.product_request_id
         JOIN products p ON p.product_id = pr.product_id
         JOIN categories c ON c.category_id = p.category_id
         ${whereSql}`,
        values
    );

    const offset = (page - 1) * limit;
    values.push(limit, offset);

    const listRes = await pool.query(
        `
        SELECT
            r.result_id,
            r.auction_id,
            r.sale_price,
            r.sale_method,
            r.created_at AS sold_at,
            a.auction_type,
            a.base_price,
            p.title,
            p.brand,
            p.condition,
            c.category_id,
            c.category_name
        FROM results r
        JOIN auctions a ON a.auction_id = r.auction_id
        JOIN product_requests pr ON pr.product_request_id = a.product_request_id
        JOIN products p ON p.product_id = pr.product_id
        JOIN categories c ON c.category_id = p.category_id
        ${whereSql}
        ORDER BY r.created_at DESC
        LIMIT $${values.length - 1} OFFSET $${values.length}
        `,
        values
    );

    return { items: listRes.rows, total: countRes.rows[0].total, page, limit };
};

export const findBySellerId = async (sellerId, { status } = {}) => {
    const conditions = ["p.user_id = $1", "a.deleted_at IS NULL"];
    const values = [sellerId];

    if (status) {
        values.push(status);
        conditions.push(`a.status = $${values.length}`);
    }

    const res = await pool.query(
        `
        SELECT
            a.*,
            p.product_id,
            p.title,
            p.brand,
            c.category_name,
            (SELECT COUNT(*)::int FROM participants part WHERE part.auction_id = a.auction_id AND part.status IN ('ACTIVE', 'WINNER', 'LOST')) AS participant_count,
            (SELECT COUNT(*)::int FROM bids b WHERE b.auction_id = a.auction_id) AS bid_count
        FROM auctions a
        JOIN product_requests pr ON pr.product_request_id = a.product_request_id
        JOIN products p ON p.product_id = pr.product_id
        JOIN categories c ON c.category_id = p.category_id
        WHERE ${conditions.join(" AND ")}
        ORDER BY a.auction_id DESC
        `,
        values
    );
    return res.rows;
};

export const findById = async (auctionId) => {
    const res = await pool.query(
        `
        SELECT
            a.*,
            pr.product_id,
            pr.expert_id,
            pr.estimated_min_price,
            pr.estimated_max_price,
            pr.expert_decision,
            pr.remarks AS verification_remarks,
            e.name AS expert_name,
            p.user_id AS seller_id,
            p.category_id,
            c.category_name,
            p.title,
            p.brand,
            p.serial_number,
            p.description,
            p.condition,
            p.status AS product_status,
            p.listed AS product_listed,
            p.cooldown_until,
            u.username AS seller_username,
            (SELECT COUNT(*)::int FROM participants part WHERE part.auction_id = a.auction_id AND part.status IN ('ACTIVE', 'WINNER', 'LOST')) AS participant_count,
            (SELECT COUNT(*)::int FROM bids b WHERE b.auction_id = a.auction_id) AS bid_count,
            (SELECT MAX(b.bid_amount) FROM bids b WHERE b.auction_id = a.auction_id) AS highest_bid
        FROM auctions a
        JOIN product_requests pr ON pr.product_request_id = a.product_request_id
        JOIN products p ON p.product_id = pr.product_id
        JOIN categories c ON c.category_id = p.category_id
        JOIN users u ON u.user_id = p.user_id
        LEFT JOIN experts e ON e.expert_id = pr.expert_id
        WHERE a.auction_id = $1 AND a.deleted_at IS NULL AND p.deleted_at IS NULL
        LIMIT 1
        `,
        [auctionId]
    );
    return res.rows[0] || null;
};

export const createAuction = async (data) => {
    const res = await pool.query(
        `
        INSERT INTO auctions (
            product_request_id, auction_type, base_price, minimum_bid_increment,
            maximum_bid_limit, start_time, end_time, proxy_bidding_enabled,
            buy_now_enabled, buy_now_price, anti_sniping_enabled,
            anti_sniping_seconds, extending_seconds, security_deposit_percentage,
            entry_fee, price_reduction_enabled, price_reduction_percentage,
            payment_deadline_hours, status
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, 'DRAFT')
        RETURNING *
        `,
        [
            data.product_request_id,
            data.auction_type,
            data.base_price,
            data.minimum_bid_increment ?? 0,
            data.maximum_bid_limit ?? null,
            data.start_time,
            data.end_time,
            data.proxy_bidding_enabled ?? false,
            data.buy_now_enabled ?? false,
            data.buy_now_price ?? null,
            data.anti_sniping_enabled ?? false,
            data.anti_sniping_seconds ?? 30,
            data.extending_seconds ?? 120,
            data.security_deposit_percentage ?? 10.0,
            data.entry_fee ?? 0,
            data.price_reduction_enabled ?? false,
            data.price_reduction_percentage ?? null,
            data.payment_deadline_hours ?? 48,
        ]
    );
    return findById(res.rows[0].auction_id);
};

export const updateAuction = async (auctionId, updates) => {
    const allowedFields = [
        "auction_type",
        "base_price",
        "minimum_bid_increment",
        "maximum_bid_limit",
        "start_time",
        "end_time",
        "proxy_bidding_enabled",
        "buy_now_enabled",
        "buy_now_price",
        "anti_sniping_enabled",
        "anti_sniping_seconds",
        "extending_seconds",
        "security_deposit_percentage",
        "entry_fee",
        "price_reduction_enabled",
        "price_reduction_percentage",
        "payment_deadline_hours",
    ];
    const setClauses = [];
    const values = [];

    for (const field of allowedFields) {
        if (Object.prototype.hasOwnProperty.call(updates, field)) {
            values.push(updates[field]);
            setClauses.push(`${field} = $${values.length}`);
        }
    }

    if (setClauses.length === 0) return findById(auctionId);

    values.push(auctionId);
    await pool.query(
        `
        UPDATE auctions
        SET ${setClauses.join(", ")}, updated_at = NOW()
        WHERE auction_id = $${values.length} AND deleted_at IS NULL
        `,
        values
    );
    return findById(auctionId);
};

export const findResultByAuctionId = async (auctionId) => {
    const res = await pool.query(
        `
        SELECT
            r.*,
            part.user_id AS winner_user_id,
            u.username AS winner_username
        FROM results r
        LEFT JOIN participants part ON part.participant_id = r.participant_id
        LEFT JOIN users u ON u.user_id = part.user_id
        WHERE r.auction_id = $1
        LIMIT 1
        `,
        [auctionId]
    );
    return res.rows[0] || null;
};

export const findAllAdmin = async ({ status, search, page = 1, limit = 20 }) => {
    const conditions = ["a.deleted_at IS NULL"];
    const values = [];

    if (status) {
        values.push(status);
        conditions.push(`a.status = $${values.length}`);
    }
    if (search) {
        values.push(`%${search}%`);
        const idx = values.length;
        conditions.push(`(p.title ILIKE $${idx} OR u.username ILIKE $${idx})`);
    }

    const whereSql = `WHERE ${conditions.join(" AND ")}`;
    const countRes = await pool.query(
        `SELECT COUNT(*)::int AS total
         FROM auctions a
         JOIN product_requests pr ON pr.product_request_id = a.product_request_id
         JOIN products p ON p.product_id = pr.product_id
         JOIN users u ON u.user_id = p.user_id
         ${whereSql}`,
        values
    );

    const offset = (page - 1) * limit;
    values.push(limit, offset);

    const listRes = await pool.query(
        `
        SELECT
            a.*,
            p.title,
            p.user_id AS seller_id,
            u.username AS seller_username,
            c.category_name,
            (SELECT COUNT(*)::int FROM participants part WHERE part.auction_id = a.auction_id AND part.status <> 'CANCELLED') AS participant_count,
            (SELECT COUNT(*)::int FROM bids b WHERE b.auction_id = a.auction_id) AS bid_count
        FROM auctions a
        JOIN product_requests pr ON pr.product_request_id = a.product_request_id
        JOIN products p ON p.product_id = pr.product_id
        JOIN users u ON u.user_id = p.user_id
        JOIN categories c ON c.category_id = p.category_id
        ${whereSql}
        ORDER BY a.auction_id DESC
        LIMIT $${values.length - 1} OFFSET $${values.length}
        `,
        values
    );

    return { items: listRes.rows, total: countRes.rows[0].total, page, limit };
};

export const findParticipantById = async (participantId) => {
    const res = await pool.query(
        `
        SELECT part.*, a.status AS auction_status, a.proxy_bidding_enabled AS auction_proxy_enabled,
               p.title AS product_title, u.username, u.legal_first_name, u.legal_last_name
        FROM participants part
        JOIN auctions a ON a.auction_id = part.auction_id
        JOIN product_requests pr ON pr.product_request_id = a.product_request_id
        JOIN products p ON p.product_id = pr.product_id
        JOIN users u ON u.user_id = part.user_id
        WHERE part.participant_id = $1
        LIMIT 1
        `,
        [participantId]
    );
    return res.rows[0] || null;
};

export const findParticipantByUserAndAuction = async (userId, auctionId) => {
    const res = await pool.query(
        "SELECT * FROM participants WHERE user_id = $1 AND auction_id = $2 LIMIT 1",
        [userId, auctionId]
    );
    return res.rows[0] || null;
};

export const findParticipationsByUserId = async (userId) => {
    const res = await pool.query(
        `
        SELECT
            part.*,
            a.auction_type,
            a.base_price,
            a.start_time,
            a.end_time,
            a.status AS auction_status,
            p.title AS product_title,
            c.category_name
        FROM participants part
        JOIN auctions a ON a.auction_id = part.auction_id
        JOIN product_requests pr ON pr.product_request_id = a.product_request_id
        JOIN products p ON p.product_id = pr.product_id
        JOIN categories c ON c.category_id = p.category_id
        WHERE part.user_id = $1 AND a.deleted_at IS NULL
        ORDER BY part.participant_id DESC
        `,
        [userId]
    );
    return res.rows;
};

export const findParticipantsByAuctionId = async (auctionId) => {
    const res = await pool.query(
        `
        SELECT
            part.participant_id,
            part.user_id,
            part.auction_id,
            part.deposit_amount,
            part.entry_fee_amount,
            part.payment_status,
            part.proxy_bidding_enabled,
            part.status,
            part.created_at,
            u.username,
            u.legal_first_name,
            u.legal_last_name,
            u.email,
            u.mobile_no
        FROM participants part
        JOIN users u ON u.user_id = part.user_id
        WHERE part.auction_id = $1
        ORDER BY part.created_at ASC
        `,
        [auctionId]
    );
    return res.rows;
};

export const findBidsByAuctionId = async (auctionId, { onlyParticipantId = null } = {}) => {
    const conditions = ["b.auction_id = $1"];
    const values = [auctionId];

    if (onlyParticipantId) {
        values.push(onlyParticipantId);
        conditions.push(`b.participant_id = $${values.length}`);
    }

    const res = await pool.query(
        `
        SELECT
            b.bid_id,
            b.auction_id,
            b.participant_id,
            b.bid_amount,
            b.bid_type,
            b.bid_time,
            u.user_id,
            u.username AS bidder_username
        FROM bids b
        JOIN participants p ON p.participant_id = b.participant_id
        JOIN users u ON u.user_id = p.user_id
        WHERE ${conditions.join(" AND ")}
        ORDER BY b.bid_amount DESC, b.bid_time DESC
        `,
        values
    );
    return res.rows;
};

export const findBidsByUserId = async (userId) => {
    const res = await pool.query(
        `
        SELECT
            b.bid_id,
            b.auction_id,
            b.participant_id,
            b.bid_amount,
            b.bid_type,
            b.bid_time,
            a.auction_type,
            a.status AS auction_status,
            p.title AS product_title
        FROM bids b
        JOIN participants part ON part.participant_id = b.participant_id
        JOIN auctions a ON a.auction_id = b.auction_id
        JOIN product_requests pr ON pr.product_request_id = a.product_request_id
        JOIN products p ON p.product_id = pr.product_id
        WHERE part.user_id = $1 AND a.deleted_at IS NULL
        ORDER BY b.bid_time DESC
        `,
        [userId]
    );
    return res.rows;
};
