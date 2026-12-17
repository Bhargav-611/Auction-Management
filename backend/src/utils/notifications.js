import pool from "../config/db.js";

// In-memory tracking of read notification IDs per user (no schema alteration required)
const readNotificationIdsByUser = new Map();

function getUserReadSet(userId) {
    const key = String(userId);
    if (!readNotificationIdsByUser.has(key)) {
        readNotificationIdsByUser.set(key, new Set());
    }
    return readNotificationIdsByUser.get(key);
}

export function isNotificationRead(userId, notificationId) {
    return getUserReadSet(userId).has(String(notificationId));
}

export function markNotificationReadLocal(userId, notificationId) {
    getUserReadSet(userId).add(String(notificationId));
}

export function markAllNotificationsReadLocal(userId, notificationIds) {
    const set = getUserReadSet(userId);
    for (const id of notificationIds) {
        set.add(String(id));
    }
}

export async function createNotification(userId, title, message, { client = pool, io = null } = {}) {
    const res = await client.query(
        `INSERT INTO notifications (user_id, title, message)
         VALUES ($1, $2, $3)
         RETURNING notification_id, user_id, title, message, created_at`,
        [userId, title, message]
    );
    const notification = res.rows[0];
    if (io && notification) {
        io.to(`user:${userId}`).emit("notification:new", {
            ...notification,
            is_read: false,
        });
    }
    return notification;
}
