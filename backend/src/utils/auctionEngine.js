import pool from "../config/db.js";
import { createNotification } from "./notifications.js";

const PROXY_MIN_DELAY_MS = 1000;
const PROXY_MAX_DELAY_MS = 2000;
const activeProxyLoops = new Set();
const rerunProxyAuctions = new Set();

function roundCurrency(value) {
    return Math.round(Number(value) * 100) / 100;
}

async function refundSecurityDepositTx(client, { userId, auctionId, amount }) {
    const depRes = await client.query(
        `SELECT transaction_id
         FROM transactions
         WHERE user_id = $1
           AND auction_id = $2
           AND transaction_type = 'SECURITY_DEPOSIT'
           AND status = 'SUCCESS'
         ORDER BY transaction_id DESC
         LIMIT 1`,
        [userId, auctionId]
    );
    const parentId = depRes.rows[0]?.transaction_id ?? null;

    await client.query(
        `INSERT INTO transactions (user_id, auction_id, parent_transaction_id, transaction_type, amount, payment_method, status, completed_at)
         VALUES ($1, $2, $3, 'REFUND', $4, 'ESCROW_REFUND', 'SUCCESS', NOW())`,
        [userId, auctionId, parentId, amount]
    );
}

function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

export function getRandomProxyDelayMs(minMs = PROXY_MIN_DELAY_MS, maxMs = PROXY_MAX_DELAY_MS) {
    const low = Math.max(0, Number(minMs) || PROXY_MIN_DELAY_MS);
    const high = Math.max(low, Number(maxMs) || PROXY_MAX_DELAY_MS);
    return low + Math.floor(Math.random() * (high - low + 1));
}

export function hasActiveProxyLoop(auctionId) {
    return activeProxyLoops.has(String(auctionId));
}

export function flushSocketEvents(io, pendingEvents = []) {
    if (!io || !Array.isArray(pendingEvents) || pendingEvents.length === 0) return;
    for (const evt of pendingEvents) {
        if (!evt?.event || !evt?.payload) continue;
        if (evt.room) {
            io.to(evt.room).emit(evt.event, evt.payload);
        } else {
            io.emit(evt.event, evt.payload);
        }
    }
}

function pushOrEmit(io, pendingEvents, evt) {
    if (Array.isArray(pendingEvents)) {
        pendingEvents.push(evt);
    } else if (io) {
        flushSocketEvents(io, [evt]);
    }
}

async function queueNotificationTx(client, userId, title, message, { io = null, pendingEvents = null } = {}) {
    if (Array.isArray(pendingEvents)) {
        const notification = await createNotification(userId, title, message, { client, io: null });
        if (notification) {
            pendingEvents.push({
                room: `user:${userId}`,
                event: "notification:new",
                payload: { ...notification, is_read: false },
            });
        }
        return notification;
    }
    return createNotification(userId, title, message, { client, io });
}

export async function getEffectiveCommissionPercentage(client, categoryId) {
    if (categoryId) {
        const catRes = await client.query(
            "select commission_percentage from categories WHERE category_id = $1 LIMIT 1",
            [categoryId]
        );
        if (catRes.rows[0]?.commission_percentage !== null && catRes.rows[0]?.commission_percentage !== undefined) {
            return Number(catRes.rows[0].commission_percentage);
        }
    }

    const psRes = await client.query(
        "select default_commission_percentage from paltform_settings where id = 1 LIMIT 1"
    );
    return Number(psRes.rows[0]?.default_commission_percentage ?? 8.0);
}

function getEffectiveStep(auction) {
    const inc = Number(auction.minimum_bid_increment || 0);
    return inc > 0 ? inc : 1;
}

function getEffectiveMaxLimit(auction) {
    return auction.maximum_bid_limit !== null && auction.maximum_bid_limit !== undefined
        ? Number(auction.maximum_bid_limit)
        : Infinity;
}

function validateProxyBidRules({ auction, currentHigh, bidder, targetBid }) {
    if (!bidder) return false;
    if (String(bidder.user_id) === String(auction.seller_id)) return false;

    const basePrice = roundCurrency(Number(auction.base_price));
    const maxLimit = getEffectiveMaxLimit(auction);
    const bidderCap = Math.min(Number(bidder.max_proxy_bid_price), maxLimit);

    if (!Number.isFinite(targetBid) || targetBid <= 0) return false;
    if (targetBid < basePrice) return false;
    if (targetBid > bidderCap) return false;

    if (currentHigh) {
        if (String(bidder.participant_id) === String(currentHigh.participant_id)) {
            return false;
        }
        const highAmount = Number(currentHigh.bid_amount);
        const step = getEffectiveStep(auction);
        const minRequired = roundCurrency(highAmount + step);
        if (targetBid <= highAmount || targetBid < minRequired) {
            return false;
        }
    }

    return true;
}

export async function finalizeAuctionTx(
    client,
    auctionId,
    { io = null, buyNowBid = null, pendingEvents = null } = {}
) {
    const aucRes = await client.query(
        `
        select a.*, p.user_id AS seller_id, p.category_id, p.title AS product_title
        from auctions a join products p on a.product_id = p.product_id where a.auction_id = $1 and a.deleted_at is null
        `,
        [auctionId]
    );
    const auction = aucRes.rows[0];
    if (!auction) return null;

    if (auction.status === "COMPLETED" || auction.status === "CANCELLED") {
        const existingRes = await client.query(
            "SELECT * FROM results WHERE auction_id = $1 LIMIT 1",
            [auctionId]
        );
        return existingRes.rows[0] || null;
    }

    let winningParticipantId = null;
    let winningBidId = null;
    let salePrice = null;
    let saleMethod = null;

    if (buyNowBid) {
        winningParticipantId = buyNowBid.participant_id;
        winningBidId = buyNowBid.bid_id;
        salePrice = Number(buyNowBid.amount);
        saleMethod = "BUY_NOW";
    } else {
        const bidsRes = await client.query(
            `
            select b.bid_id, b.participant_id, b.bid_amount, b.bid_type
            from bids b
            join participants p on b.participant_id = p.participant_id
            where b.auction_id = $1 and p.status in('ACTIVE', 'WINNER') 
            order by b.bid_amount desc, b.bid_time asc
            `,
            [auctionId]
        );

        if (bidsRes.rows.length > 0) {
            const topBid = bidsRes.rows[0];
            winningParticipantId = topBid.participant_id;
            winningBidId = topBid.bid_id;
            saleMethod = "BID";

            if (auction.auction_type === "Second-price sealed") {
                const secondDistinct = bidsRes.rows.find(
                    (b) => String(b.participant_id) !== String(topBid.participant_id)
                );
                salePrice = secondDistinct
                    ? Math.max(Number(auction.base_price), Number(secondDistinct.bid_amount))
                    : Number(auction.base_price);
            } else {
                salePrice = Number(topBid.bid_amount);
            }
        }
    }

    await client.query(
        "UPDATE auctions SET status = 'COMPLETED', updated_at = NOW() WHERE auction_id = $1",
        [auctionId]
    );

    const participantsRes = await client.query(
        `
        select participant_id, user_id, deposit_amount, payment_status, status
        from participants where auction_id = $1 and status <> 'CANCELLED' FOR UPDATE
        `,
        [auctionId]
    );

    if (!winningParticipantId) {
        const resInsert = await client.query(
            `
            INSERT INTO results (auction_id, payment_status, result_status)
            VALUES ($1, 'N/A', 'UNSOLD')
            RETURNING *
            `,
            [auctionId]
        );

        for (const p of participantsRes.rows) {
            await client.query(
                "UPDATE participants SET status = 'LOST', payment_status = 'REFUNDED', updated_at = NOW() WHERE participant_id = $1",
                [p.participant_id]
            );
            if (Number(p.deposit_amount) > 0 && ["HELD", "PAID"].includes(p.payment_status)) {
                await refundSecurityDepositTx(client, {
                    userId: p.user_id,
                    auctionId,
                    amount: p.deposit_amount,
                });
                await queueNotificationTx(
                    client,
                    p.user_id,
                    `Security Deposit Refunded — Auction #${auctionId}`,
                    `Auction "${auction.product_title}" closed unsold. Your security deposit has been refunded.`,
                    { io, pendingEvents }
                );
            }
        }

        await queueNotificationTx(
            client,
            auction.seller_id,
            `Auction #${auctionId} Ended Unsold`,
            `Your auction for "${auction.product_title}" closed without a winning bid.`,
            { io, pendingEvents }
        );

        pushOrEmit(io, pendingEvents, {
            room: `auction:${auctionId}`,
            event: "auction:ended",
            payload: {
                auction_id: auctionId,
                result_status: "UNSOLD",
            },
        });

        return resInsert.rows[0];
    }

    const winnerParticipant = participantsRes.rows.find(
        (p) => String(p.participant_id) === String(winningParticipantId)
    );
    const depositAdjusted = Number(winnerParticipant?.deposit_amount || 0);
    const remainingDue = Math.max(0, roundCurrency(salePrice - depositAdjusted));
    const initialPaymentStatus = remainingDue === 0 ? "PAID" : "PENDING";

    const deadlineHours = Number(auction.payment_deadline_hours || 48);
    const resInsert = await client.query(
        `
        INSERT INTO results (
            auction_id, participant_id, bid_id, sale_price,
            payment_deadline, payment_status, sale_method, result_status
        )
        VALUES ($1, $2, $3, $4, NOW() + make_interval(hours => $5), $6, $7, 'SOLD')
        RETURNING *
        `,
        [
            auctionId,
            winningParticipantId,
            winningBidId,
            salePrice,
            deadlineHours,
            initialPaymentStatus,
            saleMethod,
        ]
    );
    const resultRow = resInsert.rows[0];

    await client.query(
        "UPDATE participants SET status = 'WINNER', payment_status = 'ADJUSTED', updated_at = NOW() WHERE participant_id = $1",
        [winningParticipantId]
    );

    for (const p of participantsRes.rows) {
        if (String(p.participant_id) === String(winningParticipantId)) continue;
        await client.query(
            "UPDATE participants SET status = 'LOST', payment_status = 'REFUNDED', updated_at = NOW() WHERE participant_id = $1",
            [p.participant_id]
        );
        if (Number(p.deposit_amount) > 0 && ["HELD", "PAID"].includes(p.payment_status)) {
            await refundSecurityDepositTx(client, {
                userId: p.user_id,
                auctionId,
                amount: p.deposit_amount,
            });
            await queueNotificationTx(
                client,
                p.user_id,
                `Security Deposit Refunded — Auction #${auctionId}`,
                `Auction "${auction.product_title}" has ended. Your security deposit of ${p.deposit_amount} has been refunded.`,
                { io, pendingEvents }
            );
        }
    }

    let createdOrder = null;
    if (winnerParticipant) {
        const addrRes = await client.query(
            "SELECT address_id FROM addresses WHERE user_id = $1 ORDER BY address_id DESC LIMIT 1",
            [winnerParticipant.user_id]
        );

        const commissionPct = await getEffectiveCommissionPercentage(client, auction.category_id);
        const commissionAmount = roundCurrency((salePrice * commissionPct) / 100);
        const netSellerPayout = roundCurrency(salePrice - commissionAmount);

        const orderRes = await client.query(
            `
            INSERT INTO orders (
                result_id, address_id, order_amount, commission_amount, net_seller_payout
            )
            VALUES ($1, $2, $3, $4, $5)
            RETURNING *
            `,
            [resultRow.result_id, addrRes.rows[0].address_id, salePrice, commissionAmount, netSellerPayout]
        );
        createdOrder = orderRes.rows[0];

        await queueNotificationTx(
            client,
            winnerParticipant.user_id,
            `Congratulations! You Won "${auction.product_title}"`,
            remainingDue > 0
                ? `Winning price: ${salePrice}. Security deposit (${depositAdjusted}) adjusted. Complete remaining payment of ${remainingDue} within ${deadlineHours} hours.`
                : `Winning price: ${salePrice} fully covered by your deposit. Your order #${createdOrder?.order_id || ""} is ready.`,
            { io, pendingEvents }
        );

        pushOrEmit(io, pendingEvents, {
            room: `user:${winnerParticipant.user_id}`,
            event: "auction:won",
            payload: {
                auction_id: auctionId,
                result_id: resultRow.result_id,
                order_id: createdOrder?.order_id || null,
                sale_price: salePrice,
                remaining_due: remainingDue,
            },
        });
    }

    await queueNotificationTx(
        client,
        auction.seller_id,
        `Auction #${auctionId} Sold — "${auction.product_title}"`,
        `Your item sold for ${salePrice}. ${remainingDue > 0 ? "Awaiting buyer's remaining payment before dispatch." : "Payment complete; ready to ship."}`,
        { io, pendingEvents }
    );

    pushOrEmit(io, pendingEvents, {
        room: `auction:${auctionId}`,
        event: "auction:ended",
        payload: {
            auction_id: auctionId,
            result_status: "SOLD",
            sale_price: salePrice,
            sale_method: saleMethod,
        },
    });

    return { ...resultRow, order_id: createdOrder?.order_id || null };
}

export async function applyAntiSnipingTx(client, auction, io = null, pendingEvents = null) {
    if (!auction.anti_sniping_enabled) return auction;
    const thresholdSec = Number(auction.anti_sniping_seconds || 30);
    const extendSec = Number(auction.extending_seconds || 120);
    const endMs = new Date(auction.end_time).getTime();
    const remSec = (endMs - Date.now()) / 1000;

    if (remSec > 0 && remSec <= thresholdSec) {
        const extRes = await client.query(
            `UPDATE auctions
             SET end_time = end_time + ($1 || ' seconds')::interval,
                 updated_at = NOW()
             WHERE auction_id = $2
             RETURNING *`,
            [String(extendSec), auction.auction_id]
        );
        const updated = extRes.rows[0];
        if (updated) {
            pushOrEmit(io, pendingEvents, {
                room: `auction:${auction.auction_id}`,
                event: "auction:extended",
                payload: {
                    auction_id: auction.auction_id,
                    end_time: updated.end_time,
                    extended_by_seconds: extendSec,
                },
            });
        }
        return updated;
    }
    return auction;
}

/**
 * Execute a single automatic proxy bid inside its own PostgreSQL transaction,
 * acquiring FOR UPDATE on the auction row, validating against the latest highest bid,
 * releasing the lock before returning/waiting, and emitting Socket.IO events strictly after commit.
 */

export async function executeSingleProxyBidStep(auctionId, io = null) {
    const client = await pool.connect();
    const pendingEvents = [];
    let committed = false;

    try {
        await client.query("BEGIN");

        const aucRes = await client.query(
            `select a.auction_id, a.status, a.proxy_bidding_enabled, a.auction_type, a.end_time, a.base_price,
                a.maximum_bid_limit, a.minimum_bid_increment, a.anti_sniping_enabled, a.anti_sniping_seconds, a.extending_seconds,
                p.user_id AS seller_id, p.title AS product_title
             from auctions a
             join products p on p.product_id = a.product_id
             where a.auction_id = $1 AND a.deleted_at IS NULL
             FOR UPDATE OF a`,
            [auctionId]
        );
        let auction = aucRes.rows[0];

        if (!auction || auction.status !== "LIVE" || !auction.proxy_bidding_enabled || auction.auction_type !== "Open-bid") {
            await client.query("COMMIT");
            committed = true;
            return { placed: false, shouldContinue: false, stopped: true };
        }

        if (new Date(auction.end_time) <= new Date()) {
            await finalizeAuctionTx(client, auction.auction_id, { io, pendingEvents });
            await client.query("COMMIT");
            committed = true;
            return { placed: false, shouldContinue: false, stopped: true, finalized: true, pendingEvents };
        }

        const highRes = await client.query(
            `
            select b.bid_id, b.participant_id, b.bid_amount, p.user_id as bidder_user_id
            from bids b
            join participants p on p.participant_id = b.participant_id
            where b.auction_id = $1
            order by b.bid_amount desc, b.bid_time asc
            LIMIT 1`,
            [auction.auction_id]
        );
        const currentHigh = highRes.rows[0] || null;

        const step = getEffectiveStep(auction);
        const basePrice = roundCurrency(Number(auction.base_price));
        const maxLimit = getEffectiveMaxLimit(auction);
        const minRequired = currentHigh
            ? roundCurrency(Number(currentHigh.bid_amount) + step)
            : basePrice;

        if (minRequired > maxLimit) {
            await client.query("COMMIT");
            committed = true;
            return { placed: false, shouldContinue: false };
        }

        const proxyRes = await client.query(
            `select part.participant_id, part.user_id, u.username AS bidder_username,
                    part.max_proxy_bid_price, part.updated_at, part.created_at
             from participants part
             join users u ON u.user_id = part.user_id
             where part.auction_id = $1
               and part.status = 'ACTIVE'
               and part.proxy_bidding_enabled = TRUE
               and part.max_proxy_bid_price IS NOT NULL
             order by part.max_proxy_bid_price DESC
             FOR UPDATE OF part`,
            [auction.auction_id]
        );

        const eligible = proxyRes.rows.filter(
            (c) =>
                String(c.user_id) !== String(auction.seller_id) &&
                (!currentHigh || String(c.participant_id) !== String(currentHigh.participant_id)) &&
                Number(c.max_proxy_bid_price) >= minRequired
        );

        const challenger = eligible[0] || null;
        if (
            !challenger ||
            !validateProxyBidRules({ auction, currentHigh, bidder: challenger, targetBid: minRequired })
        ) {
            await client.query("COMMIT");
            committed = true;
            return { placed: false, shouldContinue: false };
        }

        const bidInsert = await client.query(
            `INSERT INTO bids (auction_id, participant_id, bid_amount, bid_type)
             VALUES ($1, $2, $3, 'PROXY')
             RETURNING *`,
            [auction.auction_id, challenger.participant_id, minRequired]
        );
        const newBid = bidInsert.rows[0];

        auction = await applyAntiSnipingTx(client, auction, io, pendingEvents);

        pendingEvents.push({
            room: `auction:${auction.auction_id}`,
            event: "bid:placed",
            payload: {
                auction_id: auction.auction_id,
                bid_id: newBid.bid_id,
                participant_id: newBid.participant_id,
                user_id: challenger.user_id,
                bidder_username: challenger.bidder_username,
                bid_amount: Number(newBid.bid_amount),
                bid_type: newBid.bid_type,
                bid_time: newBid.bid_time,
            },
        });

        if (currentHigh && String(currentHigh.participant_id) !== String(challenger.participant_id)) {
            pendingEvents.push({
                room: `user:${currentHigh.bidder_user_id}`,
                event: "bid:outbid",
                payload: {
                    auction_id: auction.auction_id,
                    new_highest_bid: Number(newBid.bid_amount),
                },
            });
        }

        const nextMinRequired = roundCurrency(Number(newBid.bid_amount) + step);
        const shouldContinue =
            nextMinRequired <= maxLimit &&
            proxyRes.rows.some(
                (c) =>
                    String(c.user_id) !== String(auction.seller_id) &&
                    String(c.participant_id) !== String(challenger.participant_id) &&
                    Number(c.max_proxy_bid_price) >= nextMinRequired
            );

        await client.query("COMMIT");
        committed = true;

        return {
            placed: true,
            shouldContinue,
            bid: newBid,
            pendingEvents,
        };
    } catch (error) {
        if (!committed) {
            try {
                await client.query("ROLLBACK");
            } catch {
                // ignore rollback failure
            }
        }
        throw error;
    } finally {
        client.release();
    }
}

async function runProxyBiddingLoop(auctionId, io = null, { delayMsFn = getRandomProxyDelayMs } = {}) {
    const key = String(auctionId);

    try {
        while (true) {
            const delayMs = delayMsFn();
            if (delayMs > 0) {
                await sleep(delayMs);
            }

            const result = await executeSingleProxyBidStep(auctionId, io);

            if (result.pendingEvents?.length) {
                flushSocketEvents(io, result.pendingEvents);
            }

            if (result.stopped) {
                rerunProxyAuctions.delete(key);
                activeProxyLoops.delete(key);
                break;
            }

            if (result.shouldContinue) {
                rerunProxyAuctions.delete(key);
                continue;
            }

            if (rerunProxyAuctions.has(key)) {
                rerunProxyAuctions.delete(key);
                continue;
            }

            activeProxyLoops.delete(key);
            break;
        }
    } catch (error) {
        console.error(`[ProxyBidding] Loop error for auction #${key}:`, error.message);
    } finally {
        activeProxyLoops.delete(key);
        rerunProxyAuctions.delete(key);
    }
}

/**
 * Start or signal the in-memory background proxy bidding loop for an auction.
 * Ensures at most one active loop per auction via activeProxyLoops Set.
 */
export function scheduleProxyBidding(auctionId, io = null, options = {}) {
    const key = String(auctionId);
    if (activeProxyLoops.has(key)) {
        rerunProxyAuctions.add(key);
        return false;
    }

    activeProxyLoops.add(key);
    rerunProxyAuctions.delete(key);

    void runProxyBiddingLoop(auctionId, io, options);
    return true;
}

export async function syncAuctionStatuses(io = null) {
    const client = await pool.connect();
    try {
        // 1. Start due UPCOMING auctions
        const toStart = await client.query(
            `select auction_id from auctions where status = 'UPCOMING' and deleted_at is null and start_time <= NOW()`
        );
        for (const row of toStart.rows) {
            const participantCount = await client.query(
                `select count(*)::int as count from participants where auction_id = $1 and status = 'ACTIVE'`,
                [row.auction_id]
            )

            if(participantCount.rows[0].count === 0) {
                await client.query(
                    `update auctions 
                    set status = 'COMPLETED', updated_at = NOW()
                    where auction_id = $1
                    `,
                    [row.auction_id]
                );

                const resInsert = await client.query(
                    `
                    insert into results (auction_id, payment_status,result_status)
                    values ($1, 'N/A', 'UNSOLD')
                    returning *
                    `,
                    [row.auction_id]
                );
                continue;
            }

            const upd = await client.query(
                `UPDATE auctions
                 SET status = 'LIVE', updated_at = NOW()
                 WHERE auction_id = $1
                 RETURNING auction_id, auction_type, proxy_bidding_enabled`,
                [row.auction_id]
            );
            const startedAuction = upd.rows[0];
            if (!startedAuction) continue;

            if (io) {
                io.to(`auction:${startedAuction.auction_id}`).emit("auction:started", {
                    auction_id: startedAuction.auction_id,
                });
            }
            if (startedAuction.auction_type === "Open-bid" && startedAuction.proxy_bidding_enabled) {
                scheduleProxyBidding(startedAuction.auction_id, io);
            }
        }

        // 2. End due LIVE auctions using the highest recorded bid at closing time
        const toEnd = await client.query(
            `select auction_id from auctions where status = 'LIVE' and end_time < NOW()`
        );
        for (const row of toEnd.rows) {
            const pendingEvents = [];
            let committed = false;
            try {
                await client.query("BEGIN");
                await finalizeAuctionTx(client, row.auction_id, { io, pendingEvents });
                await client.query("COMMIT");
                committed = true;
                flushSocketEvents(io, pendingEvents);
            } catch (endErr) {
                if (!committed) {
                    try {
                        await client.query("ROLLBACK");
                    } catch {
                        // ignore
                    }
                }
                console.error(`Auction #${row.auction_id} sync close error:`, endErr.message);
            }
        }
    } catch (error) {
        console.error("Auction sync error:", error.message);
    } finally {
        client.release();
    }
}
