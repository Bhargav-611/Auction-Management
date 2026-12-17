import { Router } from "express";

import * as adminController from "../controllers/admin.controllers.js";
import { authenticate, authorizeRoles } from "../middlewares/auth.middleware.js";
import { validate, validateParams } from "../middlewares/validate.middleware.js";
import {
    adminUserIdParamSchema,
    updateUserStatusSchema,
    updateSettingsSchema,
    updateCommissionSchema,
} from "../validators/admin.validator.js";

const router = Router();
router.use(authenticate, authorizeRoles("ADMIN"));

router.get("/dashboard", adminController.getDashboardStats);
router.get("/users", adminController.listUsers);
router.get("/users/:id", validateParams(adminUserIdParamSchema), adminController.getUserById);
router.patch("/users/:id/status", validateParams(adminUserIdParamSchema), validate(updateUserStatusSchema), adminController.updateUserStatus);
router.get("/settings", adminController.getSettings);
router.patch("/settings", validate(updateSettingsSchema), adminController.updateSettings);
router.get("/commission", adminController.getCommissionConfig);
router.patch("/commission", validate(updateCommissionSchema), adminController.updateCommissionConfig);
router.get("/reports", adminController.getReports);
router.get("/audit-logs", adminController.getAuditLogs);

export default router;
