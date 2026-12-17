import { Router } from "express";

import * as auctionController from "../controllers/auction.controllers.js";
import {
    authenticate,
    authorizeRoles,
    optionalAuthenticate,
    requireVerifiedUser,
} from "../middlewares/auth.middleware.js";
import { validate, validateParams } from "../middlewares/validate.middleware.js";
import {
    auctionIdParamSchema,
    participationIdParamSchema,
    createAuctionSchema,
    updateAuctionSchema,
    cancelAuctionSchema,
    reauctionSchema,
    unlistAuctionSchema,
    joinAuctionSchema,
    proxyBidConfigSchema,
    placeBidSchema,
} from "../validators/auction.validator.js";

// /api/v1/auctions
export const auctionRouter = Router();

auctionRouter.get("/", auctionController.listPublicAuctions);
auctionRouter.get("/past-sales", auctionController.listPastSales);
auctionRouter.get("/me", authenticate, authorizeRoles("USER"), auctionController.getMyAuctions);
auctionRouter.get("/:id", optionalAuthenticate, validateParams(auctionIdParamSchema), auctionController.getAuctionById);
auctionRouter.post("/", authenticate, authorizeRoles("USER"), requireVerifiedUser, validate(createAuctionSchema), auctionController.createAuction);
auctionRouter.patch("/:id", authenticate, authorizeRoles("USER"), requireVerifiedUser, validateParams(auctionIdParamSchema), validate(updateAuctionSchema), auctionController.updateAuction);
auctionRouter.post("/:id/publish", authenticate, authorizeRoles("USER"), requireVerifiedUser, validateParams(auctionIdParamSchema), auctionController.publishAuction);
auctionRouter.post("/:id/cancel", authenticate, authorizeRoles("USER"), requireVerifiedUser, validateParams(auctionIdParamSchema), validate(cancelAuctionSchema), auctionController.cancelAuction);
auctionRouter.post("/:id/reauction", authenticate, authorizeRoles("USER"), requireVerifiedUser, validateParams(auctionIdParamSchema), validate(reauctionSchema), auctionController.reauction);
auctionRouter.get("/:id/result", optionalAuthenticate, validateParams(auctionIdParamSchema), auctionController.getAuctionResult);

// Participation & Bidding nested under /api/v1/auctions/:id
auctionRouter.post("/:id/join", authenticate, authorizeRoles("USER"), requireVerifiedUser, validateParams(auctionIdParamSchema), validate(joinAuctionSchema), auctionController.joinAuction);
auctionRouter.get("/:id/participants", authenticate, authorizeRoles("USER", "ADMIN"), validateParams(auctionIdParamSchema), auctionController.getAuctionParticipants);

auctionRouter.post("/:id/bids", authenticate, authorizeRoles("USER"), requireVerifiedUser, validateParams(auctionIdParamSchema), validate(placeBidSchema), auctionController.placeBid);
auctionRouter.get("/:id/bids", authenticate, authorizeRoles("USER", "ADMIN"), validateParams(auctionIdParamSchema), auctionController.getAuctionBids);
auctionRouter.get("/:id/highest-bid", optionalAuthenticate, validateParams(auctionIdParamSchema), auctionController.getHighestBid);
auctionRouter.post("/:id/buy-now", authenticate, authorizeRoles("USER"), requireVerifiedUser, validateParams(auctionIdParamSchema), auctionController.buyNow);

// /api/v1/participations
export const participationRouter = Router();
participationRouter.use(authenticate);
participationRouter.get("/", authorizeRoles("USER"), auctionController.getMyParticipations);
participationRouter.get("/:id", authorizeRoles("USER", "ADMIN"), validateParams(participationIdParamSchema), auctionController.getParticipationById);
participationRouter.patch("/:id/proxy-bid", authorizeRoles("USER"), validateParams(participationIdParamSchema), validate(proxyBidConfigSchema), auctionController.updateProxyBidConfig);

// /api/v1/bids
export const bidRouter = Router();
bidRouter.use(authenticate);
bidRouter.get("/", authorizeRoles("USER"), auctionController.getMyBids);

// /api/v1/admin/auctions
export const adminAuctionRouter = Router();
adminAuctionRouter.use(authenticate, authorizeRoles("ADMIN"));
adminAuctionRouter.get("/", auctionController.adminListAuctions);
adminAuctionRouter.patch("/:id/unlist", validateParams(auctionIdParamSchema), validate(unlistAuctionSchema), auctionController.adminUnlistAuction);
