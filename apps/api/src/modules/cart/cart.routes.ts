import { Router } from "express";
import { authenticate } from "../../middleware/auth.middleware";
import {
  validateBody,
  validateParams,
} from "../../middleware/validate.middleware";
import * as cartController from "./cart.controller";
import {
  addToCartSchema,
  cartItemIdParamSchema,
  updateCartItemQuantitySchema,
} from "./cart.schema";

export const cartRoutes = Router();

cartRoutes.use(authenticate);

cartRoutes.get("/", cartController.getCart);
cartRoutes.post("/items", validateBody(addToCartSchema), cartController.addItem);
cartRoutes.patch(
  "/items/:itemId",
  validateParams(cartItemIdParamSchema),
  validateBody(updateCartItemQuantitySchema),
  cartController.updateItem,
);
cartRoutes.delete(
  "/items/:itemId",
  validateParams(cartItemIdParamSchema),
  cartController.removeItem,
);
cartRoutes.delete("/", cartController.clearCart);
