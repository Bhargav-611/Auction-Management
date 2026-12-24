import { Router } from "express";

import * as addressController from "../controllers/address.controllers.js";
import { authenticate, authorizeRoles } from "../middlewares/auth.middleware.js";
import { validate, validateParams } from "../middlewares/validate.middleware.js";
import { addressIdParamSchema, createAddressSchema, updateAddressSchema } from "../validators/address.validator.js";

const router = Router();

router.use(authenticate, authorizeRoles("USER"));

router.get("/", addressController.getMyAddresses);
router.get("/:id", validateParams(addressIdParamSchema), addressController.getMyAddressById);
router.post("/", validate(createAddressSchema), addressController.createAddress);
router.patch("/:id", validateParams(addressIdParamSchema), validate(updateAddressSchema), addressController.updateAddress);
router.delete("/:id", validateParams(addressIdParamSchema), addressController.deleteAddress);

export default router;
