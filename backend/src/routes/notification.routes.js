import { Router } from "express";
import { z } from "zod";

import * as notificationController from "../controllers/notification.controllers.js";
import { authenticate } from "../middlewares/auth.middleware.js";
import { validateParams } from "../middlewares/validate.middleware.js";

const notifIdParamSchema = z.object({
    id: z.coerce.number().int().positive("Invalid notification ID"),
});

const router = Router();
router.use(authenticate);

router.get("/", notificationController.getNotifications);
router.get("/unread-count", notificationController.getUnreadCount);
router.patch("/read-all", notificationController.markAllAsRead);
router.patch("/:id/read", validateParams(notifIdParamSchema), notificationController.markAsRead);

export default router;
