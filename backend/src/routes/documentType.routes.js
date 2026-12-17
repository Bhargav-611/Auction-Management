import { Router } from "express";
import { getDocumentTypes } from "../controllers/documentType.controllers.js";

const router = Router();

router.get("/", getDocumentTypes);

export default router;
