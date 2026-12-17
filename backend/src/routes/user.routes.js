import { Router } from "express";

import * as userController from "../controllers/user.controllers.js";
import { authenticate, authorizeRoles } from "../middlewares/auth.middleware.js";
import { validate } from "../middlewares/validate.middleware.js";
import { updateProfileSchema, bankDetailsSchema } from "../validators/user.validator.js";

const router = Router();

router.use(authenticate);

router.get("/me", authorizeRoles("USER", "ADMIN"), userController.getMe);
router.patch("/me", authorizeRoles("USER", "ADMIN"), validate(updateProfileSchema), userController.updateMe);
router.get("/me/dashboard", authorizeRoles("USER"), userController.getMyDashboard);
router.get("/me/bank-details", authorizeRoles("USER"), userController.getMyBankDetails);
router.put("/me/bank-details", authorizeRoles("USER"), validate(bankDetailsSchema), userController.updateMyBankDetails);

export default router;
