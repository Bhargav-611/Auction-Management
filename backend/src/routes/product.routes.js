import { Router } from "express";

import * as productController from "../controllers/product.controllers.js";
import { authenticate, authorizeRoles, requireVerifiedUser } from "../middlewares/auth.middleware.js";
import { validate, validateParams } from "../middlewares/validate.middleware.js";
import {
    productIdParamSchema,
    verificationRequestIdParamSchema,
    createProductSchema,
    updateProductSchema,
    unlistProductSchema,
    createVerificationRequestSchema,
    expertAccessSchema,
    expertSubmitSchema,
} from "../validators/product.validator.js";

// /api/v1/products
export const productRouter = Router();
productRouter.use(authenticate);

productRouter.post("/", authorizeRoles("USER"), requireVerifiedUser, validate(createProductSchema), productController.createProduct);
productRouter.get("/", authorizeRoles("USER"), productController.getMyProducts);
productRouter.get("/:id", authorizeRoles("USER", "ADMIN"), validateParams(productIdParamSchema), productController.getProductById);
productRouter.patch("/:id", authorizeRoles("USER"), requireVerifiedUser, validateParams(productIdParamSchema), validate(updateProductSchema), productController.updateProduct);
productRouter.delete("/:id", authorizeRoles("USER", "ADMIN"), requireVerifiedUser, validateParams(productIdParamSchema), productController.deleteProduct);

// Verification requests nested under /api/v1/products/:id/verification-requests
productRouter.post("/:id/verification-requests", authorizeRoles("USER"), requireVerifiedUser, validateParams(productIdParamSchema), validate(createVerificationRequestSchema), productController.requestVerification);
productRouter.get("/:id/verification-requests", authorizeRoles("USER", "ADMIN"), validateParams(productIdParamSchema), productController.getProductVerificationHistory);

// /api/v1/verification-requests
export const verificationRequestRouter = Router();
verificationRequestRouter.use(authenticate);
verificationRequestRouter.get("/:id", authorizeRoles("USER", "ADMIN"), validateParams(verificationRequestIdParamSchema), productController.getVerificationReportById);

// /api/v1/verification (Expert tokenized portal)
export const expertPortalRouter = Router();
expertPortalRouter.post("/access", validate(expertAccessSchema), productController.expertAccessProduct);
expertPortalRouter.post("/submit", validate(expertSubmitSchema), productController.expertSubmitVerification);

// /api/v1/admin/products
export const adminProductRouter = Router();
adminProductRouter.use(authenticate, authorizeRoles("ADMIN"));
adminProductRouter.get("/", productController.adminListProducts);
adminProductRouter.patch("/:id/unlist", validateParams(productIdParamSchema), validate(unlistProductSchema), productController.adminUnlistProduct);

// /api/v1/admin/verification-requests
export const adminVerificationRouter = Router();
adminVerificationRouter.use(authenticate, authorizeRoles("ADMIN"));
adminVerificationRouter.get("/", productController.adminListVerificationRequests);
