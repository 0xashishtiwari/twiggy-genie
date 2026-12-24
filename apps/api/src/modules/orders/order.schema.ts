import { z } from "zod";

export const ORDER_STATUSES = [
  "PLACED",
  "ACCEPTED",
  "PREPARING",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
  "CANCELLED",
] as const;

export const orderIdParamSchema = z.object({
  orderId: z.string().uuid("Invalid order ID"),
});

export const orderListQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(20),
  cursor: z.string().uuid("Invalid cursor").optional(),
  status: z.enum(ORDER_STATUSES).optional(),
});

export const cancelOrderSchema = z.object({
  reason: z.string().trim().max(500).optional(),
});

export type OrderListQuery = z.infer<typeof orderListQuerySchema>;
export type OrderIdParams = z.infer<typeof orderIdParamSchema>;
export type CancelOrderInput = z.infer<typeof cancelOrderSchema>;
