import { Router } from "express";

import * as documentController from "../controllers/document.controllers.js";
import { authenticate, authorizeRoles } from "../middlewares/auth.middleware.js";
import { validateParams } from "../middlewares/validate.middleware.js";
import { uploadPrivateFile } from "../middlewares/upload.middleware.js";
import { documentIdParamSchema } from "../validators/document.validator.js";

const router = Router();

router.use(authenticate);

router.get("/", documentController.listEntityDocuments);
router.post("/", authorizeRoles("USER", "ADMIN"), uploadPrivateFile, documentController.uploadDocument);
router.get("/:id", validateParams(documentIdParamSchema), documentController.accessDocument);
router.delete("/:id", validateParams(documentIdParamSchema), documentController.deleteDocument);

export default router;
