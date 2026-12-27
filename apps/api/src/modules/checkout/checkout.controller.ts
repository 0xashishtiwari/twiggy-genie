import type { Request, Response } from "express";
import { ApiError } from "../../utils/api-error";
import { asyncHandler } from "../../utils/async-handler";
import * as checkoutService from "./checkout.service";
import type {
  ConfirmOrderInput,
  PreviewOrderInput,
} from "./checkout.schema";

function requireUserId(req: Request): string {
  if (!req.user) {
    throw ApiError.unauthorized("Authentication required");
  }
  return req.user.id;
}

export const preview = asyncHandler(async (req: Request, res: Response) => {
  const input = (req.body ?? {}) as PreviewOrderInput;
  const data = await checkoutService.createPreview(
    requireUserId(req),
    input,
  );
  res.status(201).json({
    success: true,
    message: "Order preview created",
    data,
  });
});

export const confirm = asyncHandler(async (req: Request, res: Response) => {
  const input = req.body as ConfirmOrderInput;
  const data = await checkoutService.confirmOrder(requireUserId(req), input);
  res.status(201).json({
    success: true,
    message: "Order placed successfully",
    data,
  });
});
