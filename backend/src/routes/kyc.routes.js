import { Router } from "express";

import * as kycController from "../controllers/kyc.controllers.js";
import { authenticate, authorizeRoles } from "../middlewares/auth.middleware.js";
import { validate, validateParams } from "../middlewares/validate.middleware.js";
import {
    kycIdParamSchema,
    submitKycSchema,
    resubmitKycSchema,
    reviewKycSchema,
} from "../validators/kyc.validator.js";

const kycRouter = Router();
kycRouter.use(authenticate, authorizeRoles("USER"));

kycRouter.post("/", validate(submitKycSchema), kycController.submitKyc);
kycRouter.get("/me", kycController.getMyKyc);
kycRouter.patch("/:id", validateParams(kycIdParamSchema), validate(resubmitKycSchema), kycController.resubmitKyc);

export const adminKycRouter = Router();
adminKycRouter.use(authenticate, authorizeRoles("ADMIN"));

adminKycRouter.get("/", kycController.adminListKyc);
adminKycRouter.get("/:id", validateParams(kycIdParamSchema), kycController.adminGetKycById);
adminKycRouter.patch("/:id/review", validateParams(kycIdParamSchema), validate(reviewKycSchema), kycController.adminReviewKyc);

export default kycRouter;
