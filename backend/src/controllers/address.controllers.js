import { success } from "zod";
import * as addressRepository from "../repositories/address.repository.js";
import AppError from "../utils/AppError.js";

async function getOwnedAddressOrThrow(addressId, userId) {
    const address = await addressRepository.findById(addressId);
    if (!address) {
        throw new AppError("Address not found", 404);
    }
    if (String(address.user_id) !== String(userId)) {
        throw new AppError("Forbidden: you do not own this address", 403);
    }
    return address;
}

export const getMyAddresses = async (req, res, next) => {
    try {
        const addresses = await addressRepository.findByUserId(req.user.user_id);

        return res.status(200).json({
            success: true,
            data: addresses,
        });
    } catch (error) {
        return next(error);
    }
};

export const getMyAddressById = async (req, res, next) => {
    try {

        const address = await addressRepository.findById(req.params.id);

        if(req.user.user_id !== address.user_id) {
            throw new AppError("You are not own this address", 404)
        }

        return res.status(200).json({
            success: true,
            data: address,
        });
    } catch (error) {
        return next(error);
    }
}

export const createAddress = async (req, res, next) => {
    try {
        const address = await addressRepository.createAddress(req.user.user_id, req.body);

        return res.status(201).json({
            success: true,
            message: "Address added successfully",
            data: address,
        });
    } catch (error) {
        return next(error);
    }
};

export const updateAddress = async (req, res, next) => {
    try {
        const addressId = req.params.id;
        await getOwnedAddressOrThrow(addressId, req.user.user_id);

        const updated = await addressRepository.updateAddress(addressId, req.body);

        return res.status(200).json({
            success: true,
            message: "Address updated successfully",
            data: updated,
        });
    } catch (error) {
        return next(error);
    }
};

export const deleteAddress = async (req, res, next) => {
    try {
        const addressId = req.params.id;
        await getOwnedAddressOrThrow(addressId, req.user.user_id);

        try {
            await addressRepository.deleteAddress(addressId);
        } catch (err) {
            if (err.code === "23503") {
                throw new AppError("Address cannot be deleted because it is linked to an existing order", 409);
            }
            throw err;
        }

        return res.status(200).json({
            success: true,
            message: "Address deleted successfully",
        });
    } catch (error) {
        return next(error);
    }
};
