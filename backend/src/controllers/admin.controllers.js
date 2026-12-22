import pool from "../config/db.js";
import * as userRepository from "../repositories/user.repository.js";
import * as addressRepository from "../repositories/address.repository.js";
import * as kycRepository from "../repositories/kyc.repository.js";
import { syncAuctionStatuses } from "../utils/auctionEngine.js";
import AppError from "../utils/AppError.js";

export const getDashboardStats = async (req, res, next) => {
    try {
        await syncAuctionStatuses(req.app.get("io"));

        const statsRes = await pool.query(`
                select u.*, p.*, a.*, o.*, d.*

                from (
                    select count(*) as total_users,
                    count(*) filter (where kyc_status = 'PENDING') as pending_kyc, 
                    count(*) filter (where kyc_status = 'APPROVED') as verified_users
                    from users where deleted_at IS NULL and role = 'USER'
                ) as u

                cross join (
                    select count(*) as total_products,
                    count(*) filter(where status = 'PENDING_THIRD_PARTY_VERIFICATION') as pending_verification_products
                    from products where deleted_at IS NULL
                ) as p

                cross join (
                    select count(*) filter (where status = 'UPCOMING') as upcoming_auctions,
                    count(*) filter( where status = 'LIVE') as live_auctions,
                    count(*) filter ( where status = 'COMPLETED') AS completed_auctions
                    from auctions where deleted_at IS NULL
                ) as a

                cross join (
                    select count(*) as total_orders,
                    count(*) filter (where settlement_status = 'PENDING') as pending_settlements,
                    coalesce(sum(order_amount) filter (where settlement_status <> 'REFUNDED_TO_BUYER' AND order_status <> 'CANCELLED'), 0) as total_gmv,
                    coalesce(sum(commission_amount ) filter (where settlement_status <> 'REFUNDED_TO_BUYER' AND order_status <> 'CANCELLED'), 0) as total_commission
                    from orders
                ) as o

                cross join (
                    SELECT COUNT(*) AS open_disputes FROM disputes WHERE deleted_at IS NULL AND status NOT IN ('RESOLVED', 'REJECTED')
                ) as d
            `);


        // const statsRes = await pool.query(`
        //     SELECT
        //         (SELECT COUNT(*)::int FROM users WHERE deleted_at IS NULL AND role = 'USER') AS total_users,
        //         (SELECT COUNT(*)::int FROM users WHERE deleted_at IS NULL AND role = 'USER' AND kyc_status = 'PENDING') AS pending_kyc,
        //         (SELECT COUNT(*)::int FROM users WHERE deleted_at IS NULL AND role = 'USER' AND kyc_status = 'APPROVED') AS verified_users,
        //         (SELECT COUNT(*)::int FROM products WHERE deleted_at IS NULL) AS total_products,
        //         (SELECT COUNT(*)::int FROM products WHERE deleted_at IS NULL AND status = 'PENDING_THIRD_PARTY_VERIFICATION') AS pending_verification_products,
        //         (SELECT COUNT(*)::int FROM auctions WHERE deleted_at IS NULL AND status = 'UPCOMING') AS upcoming_auctions,
        //         (SELECT COUNT(*)::int FROM auctions WHERE deleted_at IS NULL AND status = 'LIVE') AS live_auctions,
        //         (SELECT COUNT(*)::int FROM auctions WHERE deleted_at IS NULL AND status = 'COMPLETED') AS completed_auctions,
        //         (SELECT COUNT(*)::int FROM orders) AS total_orders,
        //         (SELECT COUNT(*)::int FROM orders WHERE settlement_status = 'PENDING') AS pending_settlements,
        //         (SELECT COUNT(*)::int FROM disputes WHERE deleted_at IS NULL AND status NOT IN ('RESOLVED', 'REJECTED')) AS open_disputes,
        //         (SELECT COALESCE(SUM(order_amount), 0)::numeric(14,2) FROM orders WHERE settlement_status <> 'REFUNDED_TO_BUYER' AND order_status <> 'CANCELLED') AS total_gmv,
        //         (SELECT COALESCE(SUM(commission_amount), 0)::numeric(14,2) FROM orders WHERE settlement_status <> 'REFUNDED_TO_BUYER' AND order_status <> 'CANCELLED') AS total_commission
        // `);

        return res.status(200).json({
            success: true,
            data: statsRes.rows[0],
        });
    } catch (error) {
        return next(error);
    }
};

export const listUsers = async (req, res, next) => {
    try {
        const conditions = ["deleted_at IS NULL"];
        const values = [];

        if (req.query.status) {
            values.push(String(req.query.status).trim().toUpperCase());
            conditions.push(`status = $${values.length}`);
        }
        if (req.query.kyc_status) {
            values.push(String(req.query.kyc_status).trim().toUpperCase());
            conditions.push(`kyc_status = $${values.length}`);
        }
        if (req.query.search) {
            values.push(`%${String(req.query.search).trim()}%`);
            const idx = values.length;
            conditions.push(`(username ilike $${idx} or email ilike $${idx} or legal_first_name ilike $${idx})`);
        }

        const whereSql = `WHERE ${conditions.join(" AND ")}`;
        const countRes = await pool.query(`select count(*) AS total FROM users ${whereSql}`, values);

        const page = Math.max(1, Number.parseInt(String(req.query.page || "1"), 10) || 1);
        const limit = Math.min(100, Math.max(1, Number.parseInt(String(req.query.limit || "20"), 10) || 20));
        const offset = (page - 1) * limit;
        values.push(limit, offset);

        const listRes = await pool.query(
            `select user_id, username, legal_first_name, legal_last_name, mobile_no, email, date_of_birth, role, status, kyc_status
             from users
             ${whereSql}
             limit $${values.length - 1} offset $${values.length}`,
            values
        );

        return res.status(200).json({
            success: true,
            data: { items: listRes.rows, total: countRes.rows[0].total, page, limit },
        });
    } catch (error) {
        return next(error);
    }
};

export const getUserById = async (req, res, next) => {
    try {
        const user = await userRepository.findById(req.params.id);
        if (!user) {
            throw new AppError("User not found", 404);
        }

        const [addresses, kyc] = await Promise.all([
            addressRepository.findByUserId(user.user_id),
            kycRepository.findLatestByUserId(user.user_id),
        ]);

        return res.status(200).json({
            success: true,
            data: { user, addresses, kyc },
        });
    } catch (error) {
        return next(error);
    }
};

export const updateUserStatus = async (req, res, next) => {
    try {
        if (String(req.params.id) === String(req.user.user_id)) {
            throw new AppError("Admin cannot change their own account status", 400);
        }

        const updRes = await pool.query(
            `UPDATE users
             SET status = $1, updated_at = NOW()
             WHERE user_id = $2 AND deleted_at IS NULL
             RETURNING user_id, username, legal_first_name, legal_last_name, email, role, status, kyc_status, updated_at`,
            [req.body.status, req.params.id]
        );
        if (!updRes.rows[0]) {
            throw new AppError("User not found", 404);
        }

        return res.status(200).json({
            success: true,
            message: `User status updated to ${req.body.status}`,
            data: updRes.rows[0],
        });
    } catch (error) {
        return next(error);
    }
};

export const getSettings = async (req, res, next) => {
    try {
        const resRow = await pool.query("SELECT * FROM platform_settings WHERE id = 1 LIMIT 1");
        return res.status(200).json({ success: true, data: resRow.rows[0] });
    } catch (error) {
        return next(error);
    }
};

export const updateSettings = async (req, res, next) => {
    try {
        const fields = [
            "default_commission_percentage",
            "max_kyc_resubmissions",
            "max_product_resubmissions",
            "min_registration_hours",
            "min_auction_duration_minutes",
            "max_auction_duration_days",
            "min_eligible_participants",
            "reauction_limit_hours",
            "terms_policy",
        ];
        const setClauses = [];
        const values = [];

        for (const field of fields) {
            if (Object.prototype.hasOwnProperty.call(req.body, field)) {
                values.push(req.body[field]);
                setClauses.push(`${field} = $${values.length}`);
            }
        }

        const updRes = await pool.query(
            `UPDATE platform_settings
             SET ${setClauses.join(", ")}, updated_at = NOW()
             WHERE id = 1
             RETURNING *`,
            values
        );

        return res.status(200).json({
            success: true,
            message: "Platform settings updated",
            data: updRes.rows[0],
        });
    } catch (error) {
        return next(error);
    }
};

export const getCommissionConfig = async (req, res, next) => {
    try {
        const [psRes, catRes] = await Promise.all([
            pool.query("SELECT default_commission_percentage, updated_at FROM platform_settings WHERE id = 1 LIMIT 1"),
            pool.query(
                "SELECT category_id, category_name, commission_percentage, is_active FROM categories WHERE deleted_at IS NULL ORDER BY category_name ASC"
            ),
        ]);

        return res.status(200).json({
            success: true,
            data: {
                default_commission_percentage: psRes.rows[0]?.default_commission_percentage,
                updated_at: psRes.rows[0]?.updated_at,
                categories: catRes.rows,
            },
        });
    } catch (error) {
        return next(error);
    }
};

export const updateCommissionConfig = async (req, res, next) => {
    try {
        if (req.body.default_commission_percentage !== undefined) {
            await pool.query(
                "UPDATE platform_settings SET default_commission_percentage = $1, updated_at = NOW() WHERE id = 1",
                [req.body.default_commission_percentage]
            );
        }

        if (req.body.category_id !== undefined) {
            const updCat = await pool.query(
                "UPDATE categories SET commission_percentage = $1, updated_at = NOW() WHERE category_id = $2 AND deleted_at IS NULL RETURNING category_id",
                [req.body.category_commission_percentage, req.body.category_id]
            );
            if (!updCat.rows[0]) {
                throw new AppError("Category not found", 404);
            }
        }

        return getCommissionConfig(req, res, next);
    } catch (error) {
        return next(error);
    }
};

export const getReports = async (req, res, next) => {
    try {
        const [summaryRes, categorySalesRes, txnSummaryRes] = await Promise.all([
            pool.query(`
                SELECT
                    (SELECT COALESCE(SUM(order_amount), 0)::numeric(14,2) FROM orders WHERE settlement_status <> 'REFUNDED_TO_BUYER' AND order_status <> 'CANCELLED') AS total_gmv,
                    (SELECT COALESCE(SUM(commission_amount), 0)::numeric(14,2) FROM orders WHERE settlement_status <> 'REFUNDED_TO_BUYER' AND order_status <> 'CANCELLED') AS total_commission_revenue,
                    (SELECT COALESCE(SUM(net_seller_payout), 0)::numeric(14,2) FROM orders WHERE settlement_status = 'SETTLED') AS total_settled_payouts,
                    (SELECT COUNT(*)::int FROM results WHERE result_status = 'SOLD') AS sold_auctions,
                    (SELECT COUNT(*)::int FROM results WHERE result_status = 'UNSOLD') AS unsold_auctions,
                    (select coalesce(sum(
                        case
                            when t.transaction_type = 'ENTRY_FEE' then t.amount
                                when t.transaction_type = 'REFUND' and p.transaction_type = 'ENTRY_FEE' then -t.amount
                                else 0
                            end
                        ), 0)
                        from transactions t
                        left join transactions p
                            ON p.transaction_id = t.parent_transaction_id
                        where t.status = 'SUCCESS'
                        and t.transaction_type IN ('ENTRY_FEE', 'REFUND')
                    ) AS entry_fee_revenue
            `),
            pool.query(`
                SELECT
                    c.category_id,
                    c.category_name,
                    COUNT(o.order_id)::int AS order_count,
                    COALESCE(SUM(o.order_amount), 0)::numeric(14,2) AS gross_volume,
                    COALESCE(SUM(o.commission_amount), 0)::numeric(14,2) AS commission_earned
                FROM categories c
                LEFT JOIN products p ON p.category_id = c.category_id AND p.deleted_at IS NULL
                LEFT JOIN auctions a ON a.product_id = p.product_id AND a.deleted_at IS NULL
                LEFT JOIN results r ON r.auction_id = a.auction_id
                LEFT JOIN orders o
                    ON o.result_id = r.result_id
                   AND o.settlement_status <> 'REFUNDED_TO_BUYER'
                   AND o.order_status <> 'CANCELLED'
                WHERE c.deleted_at IS NULL
                GROUP BY c.category_id, c.category_name
                ORDER BY gross_volume DESC, c.category_name ASC
            `),
            pool.query(`
                SELECT
                    t.transaction_type,
                    COUNT(*)::int AS count,
                    COALESCE(SUM(t.amount), 0)::numeric(14,2) AS total_amount
                FROM transactions t
                LEFT JOIN orders o ON o.order_id = t.order_id
                GROUP BY 1
                ORDER BY 1
            `),
        ]);

        return res.status(200).json({
            success: true,
            data: {
                summary: summaryRes.rows[0],
                sales_by_category: categorySalesRes.rows,
                transactions_breakdown: txnSummaryRes.rows,
            },
        });
    } catch (error) {
        return next(error);
    }
};
