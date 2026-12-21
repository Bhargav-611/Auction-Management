import pool from "../config/db.js";
import * as financeRepository from "../repositories/finance.repository.js";
import * as addressRepository from "../repositories/address.repository.js";
import { createNotification } from "../utils/notifications.js";
import AppError from "../utils/AppError.js";

function roundCurrency(val) {
    return Math.round(Number(val) * 100) / 100;
}

async function applyPaymentConfirmationTx(client, txn, { status, paymentMethod, io }) {
    const completedAt = status === "SUCCESS" ? new Date() : null;
    const updRes = await client.query(
        `UPDATE transactions
         SET status = $1,
             payment_method = COALESCE($2, payment_method),
             completed_at = COALESCE($3, completed_at),
             updated_at = NOW()
         WHERE transaction_id = $4
         RETURNING *`,
        [status, paymentMethod ?? null, completedAt, txn.transaction_id]
    );
    const updatedTxn = updRes.rows[0];

    if (status === "SUCCESS") {
        if (["SECURITY_DEPOSIT", "ENTRY_FEE"].includes(txn.transaction_type) && txn.auction_id) {
            const pendingCount = await client.query(
                `SELECT COUNT(*)::int AS cnt
                 FROM transactions
                 WHERE user_id = $1 AND auction_id = $2
                   AND transaction_type IN ('SECURITY_DEPOSIT', 'ENTRY_FEE')
                   AND status <> 'SUCCESS'`,
                [txn.user_id, txn.auction_id]
            );
            if (pendingCount.rows[0].cnt === 0) {
                await client.query(
                    `UPDATE participants
                     SET status = 'ACTIVE', payment_status = 'HELD', updated_at = NOW()
                     WHERE user_id = $1 AND auction_id = $2 AND status = 'PENDING'`,
                    [txn.user_id, txn.auction_id]
                );
                await createNotification(
                    txn.user_id,
                    `Participation Confirmed — Auction #${txn.auction_id}`,
                    "Your security deposit and entry fee payment succeeded. You can now bid when the auction starts.",
                    { client, io }
                );
            }
        } else if (txn.transaction_type === "FINAL_PAYMENT" && txn.order_id) {
            const ord = await financeRepository.findOrderById(txn.order_id);
            if (ord) {
                await client.query(
                    "UPDATE results SET payment_status = 'PAID', updated_at = NOW() WHERE result_id = $1",
                    [ord.result_id]
                );
                await createNotification(
                    ord.seller_id,
                    `Payment Received — Order #${ord.order_id}`,
                    `Buyer completed payment for "${ord.product_title}". Please pack and submit shipment details.`,
                    { client, io }
                );
                if (io) {
                    io.to(`user:${ord.buyer_id}`).emit("order:updated", {
                        order_id: ord.order_id,
                        payment_status: "PAID",
                    });
                    io.to(`user:${ord.seller_id}`).emit("order:updated", {
                        order_id: ord.order_id,
                        payment_status: "PAID",
                    });
                }
            }
        }
    }

    if (io) {
        io.to(`user:${txn.user_id}`).emit("payment:updated", {
            transaction_id: updatedTxn.transaction_id,
            transaction_type: updatedTxn.transaction_type,
            status: updatedTxn.status,
            amount: Number(updatedTxn.amount),
        });
    }

    return updatedTxn;
}

// ==================== Payments & Refunds ====================

export const initiatePayment = async (req, res, next) => {
    const client = await pool.connect();
    const io = req.app.get("io");
    try {
        await client.query("BEGIN");
        const { transaction_type, auction_id, order_id, payment_method, confirm_payment } = req.body;

        let amount = 0;
        let existingTxn = null;

        if (transaction_type === "FINAL_PAYMENT") {
            const order = await financeRepository.findOrderById(order_id);
            if (!order) throw new AppError("Order not found", 404);
            if (String(order.buyer_id) !== String(req.user.user_id)) {
                throw new AppError("Forbidden: only the buyer can pay for this order", 403);
            }
            if (order.winner_payment_status === "PAID") {
                throw new AppError("Order is already paid", 409);
            }
            amount = Math.max(0, roundCurrency(Number(order.order_amount) - Number(order.deposit_amount || 0)));
            if (amount <= 0) {
                throw new AppError("No remaining balance due on this order", 409);
            }
        } else {
            const partRes = await client.query(
                "SELECT * FROM participants WHERE user_id = $1 AND auction_id = $2 LIMIT 1",
                [req.user.user_id, auction_id]
            );
            const part = partRes.rows[0];
            if (!part) {
                throw new AppError("Please join the auction first before paying", 404);
            }
            const txnRes = await client.query(
                `SELECT * FROM transactions
                 WHERE user_id = $1 AND auction_id = $2 AND transaction_type = $3
                 ORDER BY transaction_id DESC LIMIT 1`,
                [req.user.user_id, auction_id, transaction_type]
            );
            existingTxn = txnRes.rows[0];
            if (existingTxn && existingTxn.status === "SUCCESS") {
                throw new AppError(`${transaction_type} is already paid`, 409);
            }
            amount = existingTxn
                ? Number(existingTxn.amount)
                : transaction_type === "SECURITY_DEPOSIT"
                    ? Number(part.deposit_amount)
                    : Number(part.entry_fee_amount);
            if (amount <= 0) {
                throw new AppError(`No ${transaction_type} amount due`, 400);
            }
        }

        let txn = existingTxn;
        if (!txn) {
            const ins = await client.query(
                `INSERT INTO transactions (user_id, auction_id, order_id, transaction_type, amount, payment_method, status)
                 VALUES ($1, $2, $3, $4, $5, $6, 'PENDING')
                 RETURNING *`,
                [req.user.user_id, auction_id ?? null, order_id ?? null, transaction_type, amount, payment_method]
            );
            txn = ins.rows[0];
        }

        if (confirm_payment) {
            txn = await applyPaymentConfirmationTx(client, txn, {
                status: "SUCCESS",
                paymentMethod: payment_method,
                io,
            });
        }

        await client.query("COMMIT");
        return res.status(201).json({
            success: true,
            message: confirm_payment ? "Payment completed" : "Payment initiated",
            data: txn,
        });
    } catch (error) {
        await client.query("ROLLBACK");
        return next(error);
    } finally {
        client.release();
    }
};

export const getMyPayments = async (req, res, next) => {
    try {
        const items = await financeRepository.findUserTransactions(req.user.user_id, {
            excludeTypes: ["REFUND"],
        });
        return res.status(200).json({ success: true, data: items });
    } catch (error) {
        return next(error);
    }
};

export const getPaymentById = async (req, res, next) => {
    try {
        const txn = await financeRepository.findTransactionById(req.params.id);
        if (!txn || txn.transaction_type === "REFUND") {
            throw new AppError("Payment not found", 404);
        }
        const isAdmin = req.user.role === "ADMIN";
        const isOwner = String(txn.user_id) === String(req.user.user_id);
        if (!isAdmin && !isOwner) {
            throw new AppError("Forbidden", 403);
        }
        return res.status(200).json({ success: true, data: txn });
    } catch (error) {
        return next(error);
    }
};

export const getPaymentInvoice = async (req, res, next) => {
    try {
        const txn = await financeRepository.findTransactionById(req.params.id);
        if (!txn) {
            throw new AppError("Payment not found", 404);
        }
        const isAdmin = req.user.role === "ADMIN";
        const isOwner = String(txn.user_id) === String(req.user.user_id);
        if (!isAdmin && !isOwner) {
            throw new AppError("Forbidden", 403);
        }

        const order = txn.order_id ? await financeRepository.findOrderById(txn.order_id) : null;
        return res.status(200).json({
            success: true,
            data: {
                invoice_number: `INV-${String(txn.transaction_id).padStart(6, "0")}`,
                transaction_id: txn.transaction_id,
                transaction_type: txn.transaction_type,
                billed_to: {
                    user_id: txn.user_id,
                    username: txn.username,
                    email: txn.email,
                },
                amount: txn.amount,
                payment_method: txn.payment_method,
                status: txn.status,
                issued_at: txn.completed_at || txn.created_at,
                order: order
                    ? {
                          order_id: order.order_id,
                          product_title: order.product_title,
                          order_amount: order.order_amount,
                          commission_amount: order.commission_amount,
                          net_seller_payout: order.net_seller_payout,
                      }
                    : null,
            },
        });
    } catch (error) {
        return next(error);
    }
};

export const paymentWebhook = async (req, res, next) => {
    const client = await pool.connect();
    try {
        await client.query("BEGIN");
        const txn = await financeRepository.findTransactionById(req.body.transaction_id);
        if (!txn) {
            throw new AppError("Transaction not found", 404);
        }

        const updated = await applyPaymentConfirmationTx(client, txn, {
            status: req.body.status,
            paymentMethod: req.body.payment_method,
            io: req.app.get("io"),
        });

        await client.query("COMMIT");
        return res.status(200).json({ success: true, data: updated });
    } catch (error) {
        await client.query("ROLLBACK");
        return next(error);
    } finally {
        client.release();
    }
};

export const getMyRefunds = async (req, res, next) => {
    try {
        const items = await financeRepository.findUserTransactions(req.user.user_id, {
            types: ["REFUND"],
        });
        return res.status(200).json({ success: true, data: items });
    } catch (error) {
        return next(error);
    }
};

export const getRefundById = async (req, res, next) => {
    try {
        const txn = await financeRepository.findTransactionById(req.params.id);
        if (!txn || txn.transaction_type !== "REFUND") {
            throw new AppError("Refund not found", 404);
        }
        const isAdmin = req.user.role === "ADMIN";
        const isOwner = String(txn.user_id) === String(req.user.user_id);
        if (!isAdmin && !isOwner) {
            throw new AppError("Forbidden", 403);
        }
        return res.status(200).json({ success: true, data: txn });
    } catch (error) {
        return next(error);
    }
};

export const adminListPayments = async (req, res, next) => {
    try {
        const status = typeof req.query.status === "string" ? req.query.status.trim().toUpperCase() : undefined;
        const page = Math.max(1, Number.parseInt(String(req.query.page || "1"), 10) || 1);
        const limit = Math.min(100, Math.max(1, Number.parseInt(String(req.query.limit || "20"), 10) || 20));

        const data = await financeRepository.findAdminTransactions({
            excludeTypes: ["REFUND"],
            status: status || undefined,
            page,
            limit,
        });
        return res.status(200).json({ success: true, data });
    } catch (error) {
        return next(error);
    }
};

export const adminListRefunds = async (req, res, next) => {
    try {
        const status = typeof req.query.status === "string" ? req.query.status.trim().toUpperCase() : undefined;
        const page = Math.max(1, Number.parseInt(String(req.query.page || "1"), 10) || 1);
        const limit = Math.min(100, Math.max(1, Number.parseInt(String(req.query.limit || "20"), 10) || 20));

        const data = await financeRepository.findAdminTransactions({
            types: ["REFUND"],
            status: status || undefined,
            page,
            limit,
        });
        return res.status(200).json({ success: true, data });
    } catch (error) {
        return next(error);
    }
};

// ==================== Orders ====================

async function getAuthorizedOrder(orderId, user, roleRequired = "ANY") {
    const order = await financeRepository.findOrderById(orderId);
    if (!order) {
        throw new AppError("Order not found", 404);
    }

    const isAdmin = user.role === "ADMIN";
    const isBuyer = String(order.buyer_id) === String(user.user_id);
    const isSeller = String(order.seller_id) === String(user.user_id);

    if (roleRequired === "BUYER" && !isBuyer) {
        throw new AppError("Forbidden: only the order buyer can perform this action", 403);
    }
    if (roleRequired === "SELLER" && !isSeller) {
        throw new AppError("Forbidden: only the order seller can perform this action", 403);
    }
    if (roleRequired === "ANY" && !isAdmin && !isBuyer && !isSeller) {
        throw new AppError("Forbidden: you do not have access to this order", 403);
    }

    return order;
}

export const getMyOrders = async (req, res, next) => {
    try {
        const type = req.query.type === "sale" ? "sale" : "purchase";
        const items = await financeRepository.findOrdersByUser(req.user.user_id, type);
        return res.status(200).json({ success: true, data: items });
    } catch (error) {
        return next(error);
    }
};

export const getOrderById = async (req, res, next) => {
    try {
        const order = await getAuthorizedOrder(req.params.id, req.user, "ANY");
        const txnsRes = await pool.query(
            "SELECT * FROM transactions WHERE order_id = $1 ORDER BY transaction_id DESC",
            [order.order_id]
        );
        return res.status(200).json({
            success: true,
            data: {
                ...order,
                transactions: txnsRes.rows,
            },
        });
    } catch (error) {
        return next(error);
    }
};

export const payOrder = async (req, res, next) => {
    const client = await pool.connect();
    const io = req.app.get("io");
    try {
        await client.query("BEGIN");
        const order = await getAuthorizedOrder(req.params.id, req.user, "BUYER");

        if (order.winner_payment_status === "PAID") {
            throw new AppError("Order is already paid", 409);
        }
        if (order.order_status === "CANCELLED") {
            throw new AppError("Cannot pay for a cancelled order", 409);
        }

        const remainingDue = Math.max(
            0,
            roundCurrency(Number(order.order_amount) - Number(order.deposit_amount || 0))
        );

        let txn = null;
        if (remainingDue > 0) {
            const ins = await client.query(
                `INSERT INTO transactions (user_id, auction_id, order_id, transaction_type, amount, payment_method, status)
                 VALUES ($1, $2, $3, 'FINAL_PAYMENT', $4, $5, 'PENDING')
                 RETURNING *`,
                [
                    req.user.user_id,
                    order.auction_id,
                    order.order_id,
                    remainingDue,
                    req.body.payment_method,
                ]
            );
            txn = ins.rows[0];
            if (req.body.confirm_payment) {
                txn = await applyPaymentConfirmationTx(client, txn, {
                    status: "SUCCESS",
                    paymentMethod: req.body.payment_method,
                    io,
                });
            }
        } else {
            await client.query(
                "UPDATE results SET payment_status = 'PAID', updated_at = NOW() WHERE result_id = $1",
                [order.result_id]
            );
            await createNotification(
                order.seller_id,
                `Payment Received — Order #${order.order_id}`,
                `Buyer completed payment for "${order.product_title}". Please pack and submit shipment details.`,
                { client, io }
            );
            if (io) {
                io.to(`user:${order.buyer_id}`).emit("order:updated", {
                    order_id: order.order_id,
                    payment_status: "PAID",
                });
                io.to(`user:${order.seller_id}`).emit("order:updated", {
                    order_id: order.order_id,
                    payment_status: "PAID",
                });
            }
        }

        await client.query("COMMIT");
        const updatedOrder = await financeRepository.findOrderById(order.order_id);

        return res.status(200).json({
            success: true,
            message: req.body.confirm_payment ? "Order payment completed" : "Order payment initiated",
            data: { order: updatedOrder, transaction: txn },
        });
    } catch (error) {
        await client.query("ROLLBACK");
        return next(error);
    } finally {
        client.release();
    }
};

export const updateOrderDeliveryAddress = async (req, res, next) => {
    try {
        const order = await getAuthorizedOrder(req.params.id, req.user, "BUYER");
        if (order.winner_payment_status === "PAID") {
            throw new AppError("Delivery address cannot be changed after payment is completed", 409);
        }
        if (order.order_status !== "PENDING_DISPATCH") {
            throw new AppError("Delivery address cannot be changed after shipment", 409);
        }

        const addr = await addressRepository.findById(req.body.address_id);
        if (!addr || String(addr.user_id) !== String(req.user.user_id)) {
            throw new AppError("Selected address not found in your address book", 404);
        }

        await pool.query(
            "UPDATE orders SET address_id = $1, updated_at = NOW() WHERE order_id = $2",
            [addr.address_id, order.order_id]
        );
        const updated = await financeRepository.findOrderById(order.order_id);
        return res.status(200).json({
            success: true,
            message: "Delivery address updated",
            data: updated,
        });
    } catch (error) {
        return next(error);
    }
};

export const confirmOrderDelivery = async (req, res, next) => {
    try {
        const order = await getAuthorizedOrder(req.params.id, req.user, "BUYER");
        if (!["DISPATCHED", "DELIVERED"].includes(order.order_status)) {
            throw new AppError("Order must be dispatched before confirming delivery", 409);
        }

        await pool.query(
            `UPDATE orders
             SET order_status = 'DELIVERED',
                 delivery_date = COALESCE(delivery_date, NOW()),
                 updated_at = NOW()
             WHERE order_id = $1`,
            [order.order_id]
        );

        const io = req.app.get("io");
        await createNotification(
            order.seller_id,
            `Delivery Confirmed — Order #${order.order_id}`,
            `Buyer confirmed delivery of "${order.product_title}".`,
            { io }
        );
        if (io) {
            io.to(`user:${order.buyer_id}`).emit("order:updated", {
                order_id: order.order_id,
                order_status: "DELIVERED",
            });
            io.to(`user:${order.seller_id}`).emit("order:updated", {
                order_id: order.order_id,
                order_status: "DELIVERED",
            });
        }

        const updated = await financeRepository.findOrderById(order.order_id);
        return res.status(200).json({
            success: true,
            message: "Order delivery confirmed",
            data: updated,
        });
    } catch (error) {
        return next(error);
    }
};

export const adminListOrders = async (req, res, next) => {
    try {
        const orderStatus = typeof req.query.order_status === "string" ? req.query.order_status.trim().toUpperCase() : undefined;
        const settlementStatus = typeof req.query.settlement_status === "string" ? req.query.settlement_status.trim().toUpperCase() : undefined;
        const page = Math.max(1, Number.parseInt(String(req.query.page || "1"), 10) || 1);
        const limit = Math.min(100, Math.max(1, Number.parseInt(String(req.query.limit || "20"), 10) || 20));

        const data = await financeRepository.findAdminOrders({
            order_status: orderStatus || undefined,
            settlement_status: settlementStatus || undefined,
            page,
            limit,
        });
        return res.status(200).json({ success: true, data });
    } catch (error) {
        return next(error);
    }
};

// ==================== Shipments & Settlements ====================

export const submitShipment = async (req, res, next) => {
    const client = await pool.connect();
    const io = req.app.get("io");
    try {
        await client.query("BEGIN");
        const order = await getAuthorizedOrder(req.params.id, req.user, "SELLER");

        if (order.winner_payment_status !== "PAID") {
            throw new AppError("Buyer must complete payment before shipment can be submitted", 409);
        }
        if (order.order_status !== "PENDING_DISPATCH") {
            throw new AppError(`Shipment already submitted (status: ${order.order_status})`, 409);
        }

        // Update order to DISPATCHED and immediately initiate seller settlement (independent of delivery)
        await client.query(
            `UPDATE orders
             SET courier_name = $1,
                 tracking_number = $2,
                 dispatch_date = NOW(),
                 order_status = 'DISPATCHED',
                 settlement_status = 'SETTLED',
                 updated_at = NOW()
             WHERE order_id = $3`,
            [req.body.courier_name, req.body.tracking_number, order.order_id]
        );

        let commissionTxn = null;
        if (Number(order.commission_amount) > 0) {
            const commRes = await client.query(
                `INSERT INTO transactions (user_id, auction_id, order_id, transaction_type, amount, payment_method, status, completed_at)
                 VALUES ($1, $2, $3, 'COMMISSION', $4, 'PLATFORM_DEDUCTION', 'SUCCESS', NOW())
                 RETURNING *`,
                [order.seller_id, order.auction_id, order.order_id, order.commission_amount]
            );
            commissionTxn = commRes.rows[0];
        }

        const settleRes = await client.query(
            `INSERT INTO transactions (user_id, auction_id, order_id, parent_transaction_id, transaction_type, amount, payment_method, status, completed_at)
             VALUES ($1, $2, $3, $4, 'SETTLEMENT', $5, 'BANK_TRANSFER', 'SUCCESS', NOW())
             RETURNING *`,
            [
                order.seller_id,
                order.auction_id,
                order.order_id,
                commissionTxn?.transaction_id ?? null,
                order.net_seller_payout,
            ]
        );
        const settlementTxn = settleRes.rows[0];

        await createNotification(
            order.buyer_id,
            `Order #${order.order_id} Dispatched`,
            `Your order "${order.product_title}" has been shipped via ${req.body.courier_name} (Tracking: ${req.body.tracking_number}).`,
            { client, io }
        );
        await createNotification(
            order.seller_id,
            `Seller Settlement Initiated — Order #${order.order_id}`,
            `Shipment verified. Commission ${order.commission_amount} deducted and net payout ${order.net_seller_payout} settled.`,
            { client, io }
        );

        await client.query("COMMIT");

        if (io) {
            io.to(`user:${order.buyer_id}`).emit("order:updated", {
                order_id: order.order_id,
                order_status: "DISPATCHED",
                tracking_number: req.body.tracking_number,
            });
            io.to(`user:${order.seller_id}`).emit("settlement:updated", {
                order_id: order.order_id,
                transaction_id: settlementTxn.transaction_id,
                settlement_status: "SETTLED",
                net_seller_payout: Number(order.net_seller_payout),
            });
        }

        const updatedOrder = await financeRepository.findOrderById(order.order_id);
        return res.status(201).json({
            success: true,
            message: "Shipment validated and seller settlement initiated",
            data: {
                order: updatedOrder,
                settlement: settlementTxn,
            },
        });
    } catch (error) {
        await client.query("ROLLBACK");
        return next(error);
    } finally {
        client.release();
    }
};

export const getOrderShipment = async (req, res, next) => {
    try {
        const order = await getAuthorizedOrder(req.params.id, req.user, "ANY");
        return res.status(200).json({
            success: true,
            data: {
                order_id: order.order_id,
                order_status: order.order_status,
                courier_name: order.courier_name,
                tracking_number: order.tracking_number,
                dispatch_date: order.dispatch_date,
                delivery_date: order.delivery_date,
                shipping_address: {
                    address_line: order.address_line,
                    city: order.city,
                    state: order.state,
                    country: order.country,
                    pincode: order.pincode,
                },
            },
        });
    } catch (error) {
        return next(error);
    }
};

export const updateOrderShipment = async (req, res, next) => {
    try {
        const order = await getAuthorizedOrder(req.params.id, req.user, "SELLER");
        if (order.order_status !== "DISPATCHED") {
            throw new AppError("Shipment details can only be corrected while order is DISPATCHED", 409);
        }

        await pool.query(
            `UPDATE orders
             SET courier_name = COALESCE($1, courier_name),
                 tracking_number = COALESCE($2, tracking_number),
                 updated_at = NOW()
             WHERE order_id = $3`,
            [req.body.courier_name ?? null, req.body.tracking_number ?? null, order.order_id]
        );

        const updated = await financeRepository.findOrderById(order.order_id);
        return res.status(200).json({
            success: true,
            message: "Shipment details updated",
            data: updated,
        });
    } catch (error) {
        return next(error);
    }
};

export const trackOrderShipment = async (req, res, next) => {
    try {
        const order = await getAuthorizedOrder(req.params.id, req.user, "ANY");
        let paidAt = null;
        if (order.winner_payment_status === "PAID") {
            const paidRes = await pool.query(
                `SELECT COALESCE(
                     (SELECT t.completed_at
                      FROM transactions t
                      WHERE t.order_id = $1
                        AND t.transaction_type = 'FINAL_PAYMENT'
                        AND t.status = 'SUCCESS'
                      ORDER BY t.completed_at DESC NULLS LAST, t.transaction_id DESC
                      LIMIT 1),
                     (SELECT r.updated_at
                      FROM results r
                      WHERE r.result_id = $2)
                 ) AS paid_at`,
                [order.order_id, order.result_id]
            );
            paidAt = paidRes.rows[0]?.paid_at ?? null;
        }
        const timeline = [
            { step: "ORDER_CREATED", completed: true, at: order.created_at },
            { step: "PAYMENT_COMPLETED", completed: order.winner_payment_status === "PAID", at: paidAt },
            { step: "DISPATCHED", completed: ["DISPATCHED", "DELIVERED"].includes(order.order_status), at: order.dispatch_date },
            { step: "DELIVERED", completed: order.order_status === "DELIVERED", at: order.delivery_date },
        ];

        return res.status(200).json({
            success: true,
            data: {
                order_id: order.order_id,
                order_status: order.order_status,
                courier_name: order.courier_name,
                tracking_number: order.tracking_number,
                timeline,
            },
        });
    } catch (error) {
        return next(error);
    }
};

export const shipmentWebhook = async (req, res, next) => {
    try {
        const order = await financeRepository.findOrderById(req.body.order_id);
        if (!order) {
            throw new AppError("Order not found", 404);
        }

        const deliveryDate =
            req.body.order_status === "DELIVERED"
                ? req.body.delivery_date || new Date()
                : null;
        await pool.query(
            `UPDATE orders
             SET order_status = $1,
                 tracking_number = COALESCE($2, tracking_number),
                 delivery_date = COALESCE($3::timestamptz, delivery_date),
                 updated_at = NOW()
             WHERE order_id = $4`,
            [
                req.body.order_status,
                req.body.tracking_number ?? null,
                deliveryDate,
                order.order_id,
            ]
        );

        const io = req.app.get("io");
        if (io) {
            io.to(`user:${order.buyer_id}`).emit("order:updated", {
                order_id: order.order_id,
                order_status: req.body.order_status,
            });
            io.to(`user:${order.seller_id}`).emit("order:updated", {
                order_id: order.order_id,
                order_status: req.body.order_status,
            });
        }

        const updated = await financeRepository.findOrderById(order.order_id);
        return res.status(200).json({ success: true, data: updated });
    } catch (error) {
        return next(error);
    }
};

export const adminListShipments = async (req, res, next) => {
    try {
        const orderStatus = typeof req.query.order_status === "string"
            ? req.query.order_status.trim().toUpperCase()
            : undefined;
        const page = Math.max(1, Number.parseInt(String(req.query.page || "1"), 10) || 1);
        const limit = Math.min(100, Math.max(1, Number.parseInt(String(req.query.limit || "20"), 10) || 20));

        const data = await financeRepository.findAdminOrders({
            order_status: orderStatus || undefined,
            page,
            limit,
        });
        return res.status(200).json({ success: true, data });
    } catch (error) {
        return next(error);
    }
};

export const getMySettlements = async (req, res, next) => {
    try {
        const items = await financeRepository.findUserTransactions(req.user.user_id, {
            types: ["SETTLEMENT"],
        });
        return res.status(200).json({ success: true, data: items });
    } catch (error) {
        return next(error);
    }
};

export const getSettlementById = async (req, res, next) => {
    try {
        const txn = await financeRepository.findTransactionById(req.params.id);
        if (!txn || txn.transaction_type !== "SETTLEMENT") {
            throw new AppError("Settlement not found", 404);
        }
        const isAdmin = req.user.role === "ADMIN";
        const isOwner = String(txn.user_id) === String(req.user.user_id);
        if (!isAdmin && !isOwner) {
            throw new AppError("Forbidden", 403);
        }
        return res.status(200).json({ success: true, data: txn });
    } catch (error) {
        return next(error);
    }
};

export const settlementWebhook = async (req, res, next) => {
    const client = await pool.connect();
    try {
        await client.query("BEGIN");
        const txn = await financeRepository.findTransactionById(req.body.transaction_id);
        if (!txn || txn.transaction_type !== "SETTLEMENT") {
            throw new AppError("Settlement transaction not found", 404);
        }

        const completedAt = req.body.status === "SUCCESS" ? new Date() : null;
        const updRes = await client.query(
            `UPDATE transactions
             SET status = $1,
                 completed_at = COALESCE(completed_at, $2),
                 updated_at = NOW()
             WHERE transaction_id = $3
             RETURNING *`,
            [req.body.status, completedAt, txn.transaction_id]
        );

        if (txn.order_id && req.body.status === "SUCCESS") {
            await client.query(
                "UPDATE orders SET settlement_status = 'SETTLED', updated_at = NOW() WHERE order_id = $1",
                [txn.order_id]
            );
        }

        await client.query("COMMIT");

        req.app.get("io")?.to(`user:${txn.user_id}`).emit("settlement:updated", {
            transaction_id: txn.transaction_id,
            order_id: txn.order_id,
            status: req.body.status,
        });

        return res.status(200).json({ success: true, data: updRes.rows[0] });
    } catch (error) {
        await client.query("ROLLBACK");
        return next(error);
    } finally {
        client.release();
    }
};

export const adminListSettlements = async (req, res, next) => {
    try {
        const status = typeof req.query.status === "string" ? req.query.status.trim().toUpperCase() : undefined;
        const page = Math.max(1, Number.parseInt(String(req.query.page || "1"), 10) || 1);
        const limit = Math.min(100, Math.max(1, Number.parseInt(String(req.query.limit || "20"), 10) || 20));

        const data = await financeRepository.findAdminTransactions({
            types: ["SETTLEMENT"],
            status: status || undefined,
            page,
            limit,
        });
        return res.status(200).json({ success: true, data });
    } catch (error) {
        return next(error);
    }
};
