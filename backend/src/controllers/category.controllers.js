import * as categoryRepository from "../repositories/category.repository.js";
import AppError from "../utils/AppError.js";

export const getActiveCategoriesName = async (req, res, next) => {
    try {
        const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
        const categories = await categoryRepository.findActiveCategories(search || undefined);

        return res.status(200).json({
            success: true,
            data: categories,
        });
    } catch (error) {
        return next(error);
    }
};

export const adminCreateCategory = async (req, res, next) => {
    try {
        const existing = await categoryRepository.findByName(req.body.category_name);
        if (existing) {
            throw new AppError("Category already exists", 409);
        }

        const category = await categoryRepository.createCategory(req.body);

        return res.status(201).json({
            success: true,
            message: "Category created successfully",
            data: category,
        });
    } catch (error) {
        return next(error);
    }
};

export const adminUpdateCategory = async (req, res, next) => {
    try {
        const categoryId = req.params.id;
        const current = await categoryRepository.findById(categoryId);
        if (!current) {
            throw new AppError("Category not found", 404);
        }

        if (req.body.category_name) {
            const duplicate = await categoryRepository.findByName(req.body.category_name);
            if (duplicate && String(duplicate.category_id) !== String(categoryId)) {
                throw new AppError("Category name already exists", 409);
            }
        }

        const updated = await categoryRepository.updateCategory(categoryId, req.body);

        return res.status(200).json({
            success: true,
            message: "Category updated successfully",
            data: updated,
        });
    } catch (error) {
        return next(error);
    }
};

export const adminDeleteCategory = async (req, res, next) => {
    try {
        const deleted = await categoryRepository.softDeleteCategory(req.params.id);
        if (!deleted) {
            throw new AppError("Category not found", 404);
        }

        return res.status(200).json({
            success: true,
            message: "Category deleted successfully",
            data: deleted,
        });
    } catch (error) {
        return next(error);
    }
};
