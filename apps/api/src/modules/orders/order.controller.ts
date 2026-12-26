import type { Request, Response } from "express";
import { ApiError } from "../../utils/api-error";
import { asyncHandler } from "../../utils/async-handler";
import * as orderService from "./order.service";
import type {
  CancelOrderInput,
  OrderIdParams,
  OrderListQuery,
} from "./order.schema";

function requireUserId(req: Request): string {
  if (!req.user) {
    throw ApiError.unauthorized("Authentication required");
  }
  return req.user.id;
}

export const listOrders = asyncHandler(async (req: Request, res: Response) => {
  const query = req.query as unknown as OrderListQuery;
  const data = await orderService.listOrders(requireUserId(req), query);
  res.setHeader("Cache-Control", "no-store");
  res.status(200).json({
    success: true,
    message: "Orders fetched successfully",
    data,
  });
});

export const getOrder = asyncHandler(async (req: Request, res: Response) => {
  const { orderId } = req.params as unknown as OrderIdParams;
  const data = await orderService.getOrder(requireUserId(req), orderId);
  res.setHeader("Cache-Control", "no-store");
  res.status(200).json({
    success: true,
    message: "Order fetched successfully",
    data,
  });
});

export const trackOrder = asyncHandler(async (req: Request, res: Response) => {
  const { orderId } = req.params as unknown as OrderIdParams;
  const data = await orderService.trackOrder(requireUserId(req), orderId);
  res.setHeader("Cache-Control", "no-store");
  res.status(200).json({
    success: true,
    message: "Order tracking fetched successfully",
    data,
  });
});

export const cancelOrder = asyncHandler(async (req: Request, res: Response) => {
  const { orderId } = req.params as unknown as OrderIdParams;
  const input = req.body as CancelOrderInput;
  const data = await orderService.cancelOrder(
    requireUserId(req),
    orderId,
    input ?? {},
  );
  res.status(200).json({
    success: true,
    message: "Order cancelled",
    data,
  });
});
