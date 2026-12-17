import pool from "../config/db.js";
import {
    isNotificationRead,
    markAllNotificationsReadLocal,
    markNotificationReadLocal,
} from "../utils/notifications.js";
import AppError from "../utils/AppError.js";

export const getNotifications = async (req, res, next) => {
    try {
        const resRows = await pool.query(
            `SELECT notification_id, user_id, title, message, created_at
             FROM notifications
             WHERE user_id = $1 AND deleted_at IS NULL
             ORDER BY notification_id DESC`,
            [req.user.user_id]
        );
        const items = resRows.rows.map((n) => ({
            ...n,
            is_read: isNotificationRead(req.user.user_id, n.notification_id),
        }));
        return res.status(200).json({ success: true, data: items });
    } catch (error) {
        return next(error);
    }
};

export const getUnreadCount = async (req, res, next) => {
    try {
        const resRows = await pool.query(
            `SELECT notification_id
             FROM notifications
             WHERE user_id = $1 AND deleted_at IS NULL`,
            [req.user.user_id]
        );
        const unreadCount = resRows.rows.filter(
            (n) => !isNotificationRead(req.user.user_id, n.notification_id)
        ).length;

        return res.status(200).json({
            success: true,
            data: { unread_count: unreadCount },
        });
    } catch (error) {
        return next(error);
    }
};

export const markAsRead = async (req, res, next) => {
    try {
        const resRow = await pool.query(
            `SELECT notification_id, user_id, title, message, created_at
             FROM notifications
             WHERE notification_id = $1 AND deleted_at IS NULL
             LIMIT 1`,
            [req.params.id]
        );
        const notif = resRow.rows[0];
        if (!notif) {
            throw new AppError("Notification not found", 404);
        }
        if (String(notif.user_id) !== String(req.user.user_id)) {
            throw new AppError("Forbidden: you do not own this notification", 403);
        }

        markNotificationReadLocal(req.user.user_id, notif.notification_id);
        return res.status(200).json({
            success: true,
            message: "Notification marked as read",
            data: { ...notif, is_read: true },
        });
    } catch (error) {
        return next(error);
    }
};

export const markAllAsRead = async (req, res, next) => {
    try {
        const resRows = await pool.query(
            `SELECT notification_id
             FROM notifications
             WHERE user_id = $1 AND deleted_at IS NULL`,
            [req.user.user_id]
        );
        markAllNotificationsReadLocal(
            req.user.user_id,
            resRows.rows.map((r) => r.notification_id)
        );
        return res.status(200).json({
            success: true,
            message: "All notifications marked as read",
            data: { marked_count: resRows.rows.length },
        });
    } catch (error) {
        return next(error);
    }
};
