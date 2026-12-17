import { Router } from "express";

import * as disputeController from "../controllers/dispute.controllers.js";
import { authenticate, authorizeRoles } from "../middlewares/auth.middleware.js";
import { validate, validateParams } from "../middlewares/validate.middleware.js";
import {
    disputeIdParamSchema,
    createDisputeSchema,
    submitEvidenceSchema,
    disputeMessageSchema,
    disputeProposalSchema,
    resolveDisputeSchema,
    adminInterveneDisputeSchema,
} from "../validators/dispute.validator.js";

// /api/v1/disputes
export const disputeRouter = Router();
disputeRouter.use(authenticate);

disputeRouter.post("/", authorizeRoles("USER"), validate(createDisputeSchema), disputeController.createDispute);
disputeRouter.get("/", authorizeRoles("USER"), disputeController.getMyDisputes);
disputeRouter.get("/:id", authorizeRoles("USER", "ADMIN"), validateParams(disputeIdParamSchema), disputeController.getDisputeById);
disputeRouter.post("/:id/evidence", authorizeRoles("USER"), validateParams(disputeIdParamSchema), validate(submitEvidenceSchema), disputeController.submitEvidence);
disputeRouter.post("/:id/messages", authorizeRoles("USER"), validateParams(disputeIdParamSchema), validate(disputeMessageSchema), disputeController.postMessage);
disputeRouter.get("/:id/messages", authorizeRoles("USER", "ADMIN"), validateParams(disputeIdParamSchema), disputeController.getMessages);
disputeRouter.post("/:id/proposals", authorizeRoles("USER"), validateParams(disputeIdParamSchema), validate(disputeProposalSchema), disputeController.proposeResolution);
disputeRouter.post("/:id/resolve", authorizeRoles("USER"), validateParams(disputeIdParamSchema), validate(resolveDisputeSchema), disputeController.resolveDisputeByRaiser);

// /api/v1/admin/disputes
export const adminDisputeRouter = Router();
adminDisputeRouter.use(authenticate, authorizeRoles("ADMIN"));
adminDisputeRouter.get("/", disputeController.adminListDisputes);
adminDisputeRouter.post("/:id/intervene", validateParams(disputeIdParamSchema), validate(adminInterveneDisputeSchema), disputeController.adminInterveneDispute);
