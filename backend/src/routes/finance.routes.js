import { Router } from "express";

import * as financeController from "../controllers/finance.controllers.js";
import { authenticate, authorizeRoles, requireVerifiedUser } from "../middlewares/auth.middleware.js";
import { validate, validateParams } from "../middlewares/validate.middleware.js";
import {
    financeIdParamSchema,
    initiatePaymentSchema,
    paymentWebhookSchema,
    payOrderSchema,
    updateOrderAddressSchema,
    shipmentSchema,
    updateShipmentSchema,
    shipmentWebhookSchema,
    settlementWebhookSchema,
} from "../validators/finance.validator.js";

// /api/v1/payments
export const paymentRouter = Router();
paymentRouter.use(authenticate);
paymentRouter.post("/", authorizeRoles("USER"), requireVerifiedUser, validate(initiatePaymentSchema), financeController.initiatePayment);
paymentRouter.get("/", authorizeRoles("USER"), financeController.getMyPayments);
paymentRouter.get("/:id", authorizeRoles("USER", "ADMIN"), validateParams(financeIdParamSchema), financeController.getPaymentById);
paymentRouter.get("/:id/invoice", authorizeRoles("USER", "ADMIN"), validateParams(financeIdParamSchema), financeController.getPaymentInvoice);

// /api/v1/refunds
export const refundRouter = Router();
refundRouter.use(authenticate);
refundRouter.get("/", authorizeRoles("USER"), financeController.getMyRefunds);
refundRouter.get("/:id", authorizeRoles("USER", "ADMIN"), validateParams(financeIdParamSchema), financeController.getRefundById);

// /api/v1/orders
export const orderRouter = Router();
orderRouter.use(authenticate);
orderRouter.get("/", authorizeRoles("USER"), financeController.getMyOrders);
orderRouter.get("/:id", authorizeRoles("USER", "ADMIN"), validateParams(financeIdParamSchema), financeController.getOrderById);
orderRouter.post("/:id/pay", authorizeRoles("USER"), validateParams(financeIdParamSchema), validate(payOrderSchema), financeController.payOrder);
orderRouter.patch("/:id/delivery-address", authorizeRoles("USER"), validateParams(financeIdParamSchema), validate(updateOrderAddressSchema), financeController.updateOrderDeliveryAddress);
orderRouter.post("/:id/confirm-delivery", authorizeRoles("USER"), validateParams(financeIdParamSchema), financeController.confirmOrderDelivery);

// Shipments nested under /api/v1/orders/:id
orderRouter.post("/:id/shipment", authorizeRoles("USER"), validateParams(financeIdParamSchema), validate(shipmentSchema), financeController.submitShipment);
orderRouter.get("/:id/shipment", authorizeRoles("USER", "ADMIN"), validateParams(financeIdParamSchema), financeController.getOrderShipment);
orderRouter.patch("/:id/shipment", authorizeRoles("USER"), validateParams(financeIdParamSchema), validate(updateShipmentSchema), financeController.updateOrderShipment);
orderRouter.get("/:id/tracking", authorizeRoles("USER", "ADMIN"), validateParams(financeIdParamSchema), financeController.trackOrderShipment);

// /api/v1/settlements
export const settlementRouter = Router();
settlementRouter.use(authenticate);
settlementRouter.get("/", authorizeRoles("USER"), financeController.getMySettlements);
settlementRouter.get("/:id", authorizeRoles("USER", "ADMIN"), validateParams(financeIdParamSchema), financeController.getSettlementById);

// /api/v1/webhooks
export const webhookRouter = Router();
webhookRouter.post("/payments", validate(paymentWebhookSchema), financeController.paymentWebhook);
webhookRouter.post("/shipments", validate(shipmentWebhookSchema), financeController.shipmentWebhook);
webhookRouter.post("/settlements", validate(settlementWebhookSchema), financeController.settlementWebhook);

// Admin Finance & Oversight Routers
export const adminPaymentRouter = Router();
adminPaymentRouter.use(authenticate, authorizeRoles("ADMIN"));
adminPaymentRouter.get("/", financeController.adminListPayments);

export const adminRefundRouter = Router();
adminRefundRouter.use(authenticate, authorizeRoles("ADMIN"));
adminRefundRouter.get("/", financeController.adminListRefunds);

export const adminOrderRouter = Router();
adminOrderRouter.use(authenticate, authorizeRoles("ADMIN"));
adminOrderRouter.get("/", financeController.adminListOrders);

export const adminShipmentRouter = Router();
adminShipmentRouter.use(authenticate, authorizeRoles("ADMIN"));
adminShipmentRouter.get("/", financeController.adminListShipments);

export const adminSettlementRouter = Router();
adminSettlementRouter.use(authenticate, authorizeRoles("ADMIN"));
adminSettlementRouter.get("/", financeController.adminListSettlements);
