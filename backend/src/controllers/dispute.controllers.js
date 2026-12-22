import pool from "../config/db.js";
import * as disputeRepository from "../repositories/dispute.repository.js";
import * as financeRepository from "../repositories/finance.repository.js";
import * as auctionRepository from "../repositories/auction.repository.js";
import { createNotification } from "../utils/notifications.js";
import AppError from "../utils/AppError.js";

function assertDisputeParty(dispute, user, { allowAdmin = true } = {}) {
    const isAdmin = allowAdmin && user.role === "ADMIN";
    const isRaiser = String(dispute.user_raised_by) === String(user.user_id);
    const isRespondent =
        dispute.user_respondent_id &&
        String(dispute.user_respondent_id) === String(user.user_id);

    if (!isAdmin && !isRaiser && !isRespondent) {
        throw new AppError("Forbidden: you are not a party to this dispute", 403);
    }
}

export const createDispute = async (req, res, next) => {
    const client = await pool.connect();
    try {
        await client.query("BEGIN");
        const { order_id, auction_id, transaction_id, subject, description, documents = [] } = req.body;

        let respondentId = null;
        let resolvedOrderId = order_id ?? null;
        let resolvedAuctionId = auction_id ?? null;
        const resolvedTxnId = transaction_id ?? null;

        if (order_id) {
            const order = await financeRepository.findOrderById(order_id);
            if (!order) throw new AppError("Order not found", 404);
            const isBuyer = String(order.buyer_id) === String(req.user.user_id);
            const isSeller = String(order.seller_id) === String(req.user.user_id);
            if (!isBuyer && !isSeller) {
                throw new AppError("Forbidden: you are not related to this order", 403);
            }
            respondentId = isBuyer ? order.seller_id : order.buyer_id;
            resolvedAuctionId = resolvedAuctionId ?? order.auction_id;
        } else if (auction_id) {
            const auction = await auctionRepository.findById(auction_id);
            if (!auction) throw new AppError("Auction not found", 404);
            const isSeller = String(auction.seller_id) === String(req.user.user_id);
            const participant = await auctionRepository.findParticipantByUserAndAuction(
                req.user.user_id,
                auction_id
            );
            if (!isSeller && !participant) {
                throw new AppError("Forbidden: you are not related to this auction", 403);
            }
            respondentId = isSeller ? null : auction.seller_id;
        } else if (transaction_id) {
            const txn = await financeRepository.findTransactionById(transaction_id);
            if (!txn) throw new AppError("Transaction not found", 404);
            if (String(txn.user_id) !== String(req.user.user_id)) {
                throw new AppError("Forbidden: you do not own this transaction", 403);
            }
            resolvedOrderId = txn.order_id ?? null;
            resolvedAuctionId = txn.auction_id ?? null;
        }

        const ins = await client.query(
            `
            INSERT INTO disputes (
                order_id, auction_id, transaction_id,
                user_raised_by, user_respondent_id,
                subject, description, status
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7, 'OPEN')
            RETURNING *
            `,
            [
                resolvedOrderId,
                resolvedAuctionId,
                resolvedTxnId,
                req.user.user_id,
                respondentId,
                subject,
                description,
            ]
        );
        const dispute = ins.rows[0];

        if (documents.length > 0) {
            for (const doc of documents) {
                await client.query(
                    `INSERT INTO documents (user_id, entity_id, entity_name, document_type, document_link)
                     VALUES ($1, $2, 'DISPUTE', $3, $4)`,
                    [req.user.user_id, dispute.dispute_id, doc.document_type, doc.document_link]
                );
            }
        }

        if (respondentId) {
            await createNotification(
                respondentId,
                `New Dispute #${dispute.dispute_id} Raised`,
                `A dispute ("${subject}") was raised by @${req.user.username}. Please review and respond.`,
                { client, io: req.app.get("io") }
            );
        }

        await client.query("COMMIT");

        return res.status(201).json({
            success: true,
            message: "Dispute raised successfully",
            data: dispute,
        });
    } catch (error) {
        await client.query("ROLLBACK");
        return next(error);
    } finally {
        client.release();
    }
};

export const getMyDisputes = async (req, res, next) => {
    try {
        const items = await disputeRepository.findByUserId(req.user.user_id);
        return res.status(200).json({ success: true, data: items });
    } catch (error) {
        return next(error);
    }
};

export const getDisputeById = async (req, res, next) => {
    try {
        const dispute = await disputeRepository.findById(req.params.id);
        if (!dispute) {
            throw new AppError("Dispute not found", 404);
        }
        assertDisputeParty(dispute, req.user, { allowAdmin: true });

        const [evidence, messages] = await Promise.all([
            disputeRepository.findEvidence(dispute.dispute_id),
            disputeRepository.findMessages(dispute.dispute_id),
        ]);

        return res.status(200).json({
            success: true,
            data: {
                ...dispute,
                evidence,
                messages,
            },
        });
    } catch (error) {
        return next(error);
    }
};

export const submitEvidence = async (req, res, next) => {
    const client = await pool.connect();
    try {
        const dispute = await disputeRepository.findById(req.params.id);
        if (!dispute) throw new AppError("Dispute not found", 404);
        assertDisputeParty(dispute, req.user, { allowAdmin: false });

        if (["RESOLVED", "REJECTED"].includes(dispute.status)) {
            throw new AppError("Cannot add evidence to a closed dispute", 409);
        }

        await client.query("BEGIN");
        const insertedDocs = [];
        for (const doc of req.body.documents) {
            const dRes = await client.query(
                `INSERT INTO documents (user_id, entity_id, entity_name, document_type, document_link)
                 VALUES ($1, $2, 'DISPUTE', $3, $4)
                 RETURNING document_id, document_type, document_link, created_at`,
                [req.user.user_id, dispute.dispute_id, doc.document_type, doc.document_link]
            );
            insertedDocs.push(dRes.rows[0]);
        }

        if (req.body.note) {
            await client.query(
                "INSERT INTO dispute_messages (dispute_id, user_sender_id, message) VALUES ($1, $2, $3)",
                [dispute.dispute_id, req.user.user_id, `[EVIDENCE] ${req.body.note}`]
            );
        }

        await client.query("COMMIT");
        return res.status(201).json({
            success: true,
            message: "Evidence submitted",
            data: insertedDocs,
        });
    } catch (error) {
        await client.query("ROLLBACK");
        return next(error);
    } finally {
        client.release();
    }
};

export const postMessage = async (req, res, next) => {
    try {
        const dispute = await disputeRepository.findById(req.params.id);
        if (!dispute) throw new AppError("Dispute not found", 404);
        assertDisputeParty(dispute, req.user, { allowAdmin: false });

        if (["RESOLVED", "REJECTED"].includes(dispute.status)) {
            throw new AppError("Cannot post messages to a closed dispute", 409);
        }

        const msg = await disputeRepository.addMessage(
            dispute.dispute_id,
            req.user.user_id,
            req.body.message
        );

        const counterpartyId =
            String(dispute.user_raised_by) === String(req.user.user_id)
                ? dispute.user_respondent_id
                : dispute.user_raised_by;
        if (counterpartyId) {
            await createNotification(
                counterpartyId,
                `New Message on Dispute #${dispute.dispute_id}`,
                `@${req.user.username} posted a response on dispute #${dispute.dispute_id}.`,
                { io: req.app.get("io") }
            );
        }

        return res.status(201).json({
            success: true,
            message: "Message sent",
            data: msg,
        });
    } catch (error) {
        return next(error);
    }
};

export const getMessages = async (req, res, next) => {
    try {
        const dispute = await disputeRepository.findById(req.params.id);
        if (!dispute) throw new AppError("Dispute not found", 404);
        assertDisputeParty(dispute, req.user, { allowAdmin: true });

        const messages = await disputeRepository.findMessages(dispute.dispute_id);
        return res.status(200).json({ success: true, data: messages });
    } catch (error) {
        return next(error);
    }
};

export const proposeResolution = async (req, res, next) => {
    try {
        const dispute = await disputeRepository.findById(req.params.id);
        if (!dispute) throw new AppError("Dispute not found", 404);
        assertDisputeParty(dispute, req.user, { allowAdmin: false });

        if (["RESOLVED", "REJECTED"].includes(dispute.status)) {
            throw new AppError("Cannot propose resolution on a closed dispute", 409);
        }

        const formatted = `[PROPOSAL: ${req.body.proposed_resolution}] ${req.body.details}`;
        const msg = await disputeRepository.addMessage(
            dispute.dispute_id,
            req.user.user_id,
            formatted
        );

        const counterpartyId =
            String(dispute.user_raised_by) === String(req.user.user_id)
                ? dispute.user_respondent_id
                : dispute.user_raised_by;
        if (counterpartyId) {
            await createNotification(
                counterpartyId,
                `Resolution Proposal — Dispute #${dispute.dispute_id}`,
                `@${req.user.username} proposed: ${req.body.proposed_resolution}.`,
                { io: req.app.get("io") }
            );
        }

        return res.status(201).json({
            success: true,
            message: "Resolution proposal submitted",
            data: msg,
        });
    } catch (error) {
        return next(error);
    }
};

export const resolveDisputeByRaiser = async (req, res, next) => {
    try {
        const dispute = await disputeRepository.findById(req.params.id);
        if (!dispute) throw new AppError("Dispute not found", 404);

        // Strictly only the user who raised the dispute can voluntarily resolve it (Admin cannot use this endpoint)
        if (String(dispute.user_raised_by) !== String(req.user.user_id)) {
            throw new AppError(
                "Forbidden: only the user who raised the dispute can mark it as resolved",
                403
            );
        }
        if (["RESOLVED", "REJECTED"].includes(dispute.status)) {
            throw new AppError(`Dispute is already ${dispute.status}`, 409);
        }

        const upd = await pool.query(
            `UPDATE disputes
             SET status = 'RESOLVED',
                 resolved_by = $1,
                 resolved_at = NOW(),
                 updated_at = NOW()
             WHERE dispute_id = $2
             RETURNING *`,
            [req.user.user_id, dispute.dispute_id]
        );

        if (req.body?.resolution_note) {
            await disputeRepository.addMessage(
                dispute.dispute_id,
                req.user.user_id,
                `[RESOLVED BY RAISER] ${req.body.resolution_note}`
            );
        }

        if (dispute.user_respondent_id) {
            await createNotification(
                dispute.user_respondent_id,
                `Dispute #${dispute.dispute_id} Resolved`,
                `@${req.user.username} marked dispute #${dispute.dispute_id} as resolved.`,
                { io: req.app.get("io") }
            );
        }

        return res.status(200).json({
            success: true,
            message: "Dispute marked as resolved",
            data: upd.rows[0],
        });
    } catch (error) {
        return next(error);
    }
};

export const adminListDisputes = async (req, res, next) => {
    try {
        const status = typeof req.query.status === "string" ? req.query.status.trim().toUpperCase() : undefined;
        const search = typeof req.query.search === "string" ? req.query.search.trim() : undefined;
        const page = Math.max(1, Number.parseInt(String(req.query.page || "1"), 10) || 1);
        const limit = Math.min(100, Math.max(1, Number.parseInt(String(req.query.limit || "20"), 10) || 20));

        const data = await disputeRepository.findAllAdmin({
            status: status || undefined,
            search: search || undefined,
            page,
            limit,
        });
        return res.status(200).json({ success: true, data });
    } catch (error) {
        return next(error);
    }
};

export const adminInterveneDispute = async (req, res, next) => {
    const client = await pool.connect();
    const io = req.app.get("io");
    try {
        const dispute = await disputeRepository.findById(req.params.id);
        if (!dispute) throw new AppError("Dispute not found", 404);

        await client.query("BEGIN");
        const isClosing = ["RESOLVED", "REJECTED"].includes(req.body.status);

        const updRes = await client.query(
            `UPDATE disputes
             SET status = $1,
                 resolved_by = CASE WHEN $2 THEN $3 ELSE resolved_by END,
                 resolved_at = CASE WHEN $2 THEN NOW() ELSE resolved_at END,
                 updated_at = NOW()
             WHERE dispute_id = $4
             RETURNING *`,
            [req.body.status, isClosing, req.user.user_id, dispute.dispute_id]
        );

        await client.query(
            "INSERT INTO dispute_messages (dispute_id, user_sender_id, message) VALUES ($1, $2, $3)",
            [
                dispute.dispute_id,
                req.user.user_id,
                `[ADMIN INTERVENTION: ${req.body.status}] ${req.body.remarks}`,
            ]
        );

        let refundInfo = null;
        if (req.body.refund_buyer && dispute.order_id && req.body.status === "RESOLVED") {
            const order = await financeRepository.findOrderById(dispute.order_id);
            if (order && order.settlement_status !== "REFUNDED_TO_BUYER") {
                await client.query(
                    "UPDATE orders SET settlement_status = 'REFUNDED_TO_BUYER', order_status = 'CANCELLED', updated_at = NOW() WHERE order_id = $1",
                    [order.order_id]
                );

                // Reverse any previously recorded seller settlement and platform commission for this order.
                const reversedTxnsRes = await client.query(
                    `UPDATE transactions
                     SET status = 'FAILED',
                         payment_method = 'REFUND_REVERSAL',
                         updated_at = NOW()
                     WHERE order_id = $1
                       AND transaction_type IN ('COMMISSION', 'SETTLEMENT')
                       AND status = 'SUCCESS'
                     RETURNING transaction_id, transaction_type, amount`,
                    [order.order_id]
                );

                const reversedCommission = reversedTxnsRes.rows
                    .filter((t) => t.transaction_type === "COMMISSION")
                    .reduce((sum, t) => sum + Number(t.amount), 0);
                const reversedSettlement = reversedTxnsRes.rows
                    .filter((t) => t.transaction_type === "SETTLEMENT")
                    .reduce((sum, t) => sum + Number(t.amount), 0);

                const buyerPaymentsRes = await client.query(
                    `SELECT transaction_id, amount
                        FROM transactions
                        WHERE user_id = $1
                        AND status = 'SUCCESS'
                        AND amount > 0
                        AND (
                            (auction_id = $2 AND transaction_type IN ('SECURITY_DEPOSIT', 'ENTRY_FEE'))
                            OR (order_id = $3 AND transaction_type = 'FINAL_PAYMENT')
                        )`,
                    [order.buyer_id, order.auction_id, order.order_id]
                );

                let refundAmount = 0;

                for (const payment of buyerPaymentsRes.rows) {
                    await client.query(
                        `INSERT INTO transactions (
                                user_id, auction_id, order_id, parent_transaction_id,
                                transaction_type, amount, payment_method, status, completed_at
                            )
                            VALUES ($1, $2, $3, $4, 'REFUND', $5, 'ADMIN_INTERVENTION', 'SUCCESS', NOW())`,
                        [
                            order.buyer_id,
                            order.auction_id,
                            order.order_id,
                            payment.transaction_id,
                            payment.amount
                        ]
                    );

                    refundAmount += Number(payment.amount);
                }

                refundInfo = {
                    order_id: order.order_id,
                    buyer_id: order.buyer_id,
                    seller_id: order.seller_id,
                    refund_amount: Math.round(refundAmount * 100) / 100,
                    reversed_commission: Math.round(reversedCommission * 100) / 100,
                    reversed_settlement: Math.round(reversedSettlement * 100) / 100,
                };
            }
        }

        const buyerMsg =
            refundInfo && String(dispute.user_raised_by) === String(refundInfo.buyer_id)
                ? `Status updated to ${req.body.status}. Refund of ${refundInfo.refund_amount} issued. Remarks: ${req.body.remarks}`
                : refundInfo && String(dispute.user_raised_by) === String(refundInfo.seller_id)
                    ? `Status updated to ${req.body.status}. Order #${refundInfo.order_id} refunded to buyer (${refundInfo.refund_amount}); settlement (${refundInfo.reversed_settlement}) and commission (${refundInfo.reversed_commission}) reversed. Remarks: ${req.body.remarks}`
                    : `Status updated to ${req.body.status}: ${req.body.remarks}`;

        await createNotification(
            dispute.user_raised_by,
            `Admin Intervention on Dispute #${dispute.dispute_id}`,
            buyerMsg,
            { client, io }
        );
        if (dispute.user_respondent_id) {
            const respMsg =
                refundInfo && String(dispute.user_respondent_id) === String(refundInfo.buyer_id)
                    ? `Status updated to ${req.body.status}. Refund of ${refundInfo.refund_amount} issued. Remarks: ${req.body.remarks}`
                    : refundInfo && String(dispute.user_respondent_id) === String(refundInfo.seller_id)
                        ? `Status updated to ${req.body.status}. Order #${refundInfo.order_id} refunded to buyer (${refundInfo.refund_amount}); settlement (${refundInfo.reversed_settlement}) and commission (${refundInfo.reversed_commission}) reversed. Remarks: ${req.body.remarks}`
                        : `Status updated to ${req.body.status}: ${req.body.remarks}`;
            await createNotification(
                dispute.user_respondent_id,
                `Admin Intervention on Dispute #${dispute.dispute_id}`,
                respMsg,
                { client, io }
            );
        }

        await client.query("COMMIT");

        if (io && refundInfo) {
            io.to(`user:${refundInfo.buyer_id}`).emit("order:updated", {
                order_id: refundInfo.order_id,
                order_status: "CANCELLED",
                settlement_status: "REFUNDED_TO_BUYER",
            });
            io.to(`user:${refundInfo.seller_id}`).emit("order:updated", {
                order_id: refundInfo.order_id,
                order_status: "CANCELLED",
                settlement_status: "REFUNDED_TO_BUYER",
            });
            if (refundInfo.reversed_settlement > 0) {
                io.to(`user:${refundInfo.seller_id}`).emit("settlement:updated", {
                    order_id: refundInfo.order_id,
                    settlement_status: "REFUNDED_TO_BUYER",
                    reversed_amount: refundInfo.reversed_settlement,
                });
            }
        }

        return res.status(200).json({
            success: true,
            message: "Admin intervention recorded",
            data: updRes.rows[0],
        });
    } catch (error) {
        await client.query("ROLLBACK");
        return next(error);
    } finally {
        client.release();
    }
};
