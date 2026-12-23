import { Router } from "express";

import * as expertController from "../controllers/expert.controllers.js";
import { authenticate, authorizeRoles, requireVerifiedUser } from "../middlewares/auth.middleware.js";
import { validate, validateParams } from "../middlewares/validate.middleware.js";
import {
    expertIdParamSchema,
    createExpertSchema,
    updateExpertSchema,
} from "../validators/expert.validator.js";

const expertRouter = Router();
expertRouter.get("/", authenticate, authorizeRoles("USER"), requireVerifiedUser, expertController.getAvailableExperts);

export const adminExpertRouter = Router();
adminExpertRouter.use(authenticate, authorizeRoles("ADMIN"));

adminExpertRouter.get("/", expertController.adminListExperts);
adminExpertRouter.post("/", validate(createExpertSchema), expertController.adminCreateExpert);
adminExpertRouter.patch("/:id", validateParams(expertIdParamSchema), validate(updateExpertSchema), expertController.adminUpdateExpert);
adminExpertRouter.delete("/:id", validateParams(expertIdParamSchema), expertController.adminDeactivateExpert);
adminExpertRouter.patch("/:id/activate", validateParams(expertIdParamSchema), expertController.adminActivateExpert);

export default expertRouter;
