import type { Request, Response } from "express";
import { ApiError } from "../../utils/api-error";
import { asyncHandler } from "../../utils/async-handler";
import * as cartService from "./cart.service";
import type {
  AddToCartInput,
  CartItemIdParams,
  UpdateCartItemQuantityInput,
} from "./cart.schema";

function requireUserId(req: Request): string {
  if (!req.user) {
    throw ApiError.unauthorized("Authentication required");
  }
  return req.user.id;
}

export const getCart = asyncHandler(async (req: Request, res: Response) => {
  const data = await cartService.getCart(requireUserId(req));
  // Private per-user state must never be served from HTTP caches:
  // conditional GETs (ETag/304) caused stale empty-cart reads after
  // agent-side cart mutations.
  res.setHeader("Cache-Control", "no-store");
  res.status(200).json({
    success: true,
    message: "Cart fetched successfully",
    data,
  });
});

export const addItem = asyncHandler(async (req: Request, res: Response) => {
  const input = req.body as AddToCartInput;
  const data = await cartService.addItem(requireUserId(req), input);
  res.status(200).json({
    success: true,
    message: "Item added to cart",
    data,
  });
});

export const updateItem = asyncHandler(async (req: Request, res: Response) => {
  const { itemId } = req.params as unknown as CartItemIdParams;
  const input = req.body as UpdateCartItemQuantityInput;
  const data = await cartService.updateItemQuantity(
    requireUserId(req),
    itemId,
    input,
  );
  res.status(200).json({
    success: true,
    message: "Cart item updated",
    data,
  });
});

export const removeItem = asyncHandler(async (req: Request, res: Response) => {
  const { itemId } = req.params as unknown as CartItemIdParams;
  const data = await cartService.removeItem(requireUserId(req), itemId);
  res.status(200).json({
    success: true,
    message: "Cart item removed",
    data,
  });
});

export const clearCart = asyncHandler(async (req: Request, res: Response) => {
  const data = await cartService.clearCart(requireUserId(req));
  res.status(200).json({
    success: true,
    message: "Cart cleared",
    data,
  });
});
