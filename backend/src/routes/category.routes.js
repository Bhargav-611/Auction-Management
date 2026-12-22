import { Router } from "express";

import * as categoryController from "../controllers/category.controllers.js";
import { authenticate, authorizeRoles } from "../middlewares/auth.middleware.js";
import { validate, validateParams } from "../middlewares/validate.middleware.js";
import {
    categoryIdParamSchema,
    createCategorySchema,
    updateCategorySchema,
} from "../validators/category.validator.js";

const categoryRouter = Router();
categoryRouter.get("/", categoryController.getActiveCategoriesName);

export const adminCategoryRouter = Router();
adminCategoryRouter.use(authenticate, authorizeRoles("ADMIN"));

adminCategoryRouter.post("/", validate(createCategorySchema), categoryController.adminCreateCategory);
adminCategoryRouter.patch("/:id", validateParams(categoryIdParamSchema), validate(updateCategorySchema), categoryController.adminUpdateCategory);
adminCategoryRouter.delete("/:id", validateParams(categoryIdParamSchema), categoryController.adminDeleteCategory);

export default categoryRouter;
