import { z } from "zod";
import { VEG_TYPE_VALUES } from "../menu/menu.schema";
import type { OrderResponse as ServiceOrderResponse } from "../orders/order.types";

/**
 * Output schemas for MCP tools. These mirror the service response
 * types but are MCP-owned DTOs: fields are picked explicitly so raw
 * database records (hashes, coordinates, internal metadata) can
 * never leak through a tool result.
 */

export const restaurantResponseSchema = z.object({
  id: z.string(),
  name: z.string(),
  city: z.string(),
  cuisine: z.string(),
  description: z.string(),
  lat: z.number(),
  lng: z.number(),
  rating: z.number(),
  openHours: z.string(),
  isOpen: z.boolean(),
  isAvailable: z.boolean(),
  priceBand: z.number(),
});

export const dishResponseSchema = z.object({
  id: z.string(),
  restaurantId: z.string(),
  name: z.string(),
  vegType: z.enum(VEG_TYPE_VALUES),
  jainFriendly: z.boolean(),
  spiceLevel: z.number(),
  allergens: z.array(z.string()),
  price: z.number(),
  prepMinutes: z.number(),
  rating: z.number(),
});

export const cartItemResponseSchema = z.object({
  id: z.string(),
  dishId: z.string(),
  dishName: z.string(),
  quantity: z.number(),
  unitPrice: z.number(),
  itemTotal: z.number(),
});

export const cartResponseSchema = z.object({
  id: z.string().nullable(),
  restaurant: restaurantResponseSchema.nullable(),
  items: z.array(cartItemResponseSchema),
  subtotal: z.number(),
  totalItemCount: z.number(),
});

export const orderItemResponseSchema = z.object({
  dishId: z.string(),
  dishName: z.string(),
  quantity: z.number(),
  unitPrice: z.number(),
  itemTotal: z.number(),
});

export const orderPreviewResponseSchema = z.object({
  confirmationId: z.string(),
  expiresAt: z.string(),
  restaurant: restaurantResponseSchema,
  items: z.array(orderItemResponseSchema.extend({ priceChanged: z.boolean() })),
  subtotal: z.number(),
  deliveryFee: z.number(),
  total: z.number(),
  requiresAdditionalConfirmation: z.boolean(),
  deliveryAddress: z.string(),
  estimatedDeliveryMinutes: z.number(),
  estimatedDeliveryAt: z.string(),
});

export const placedOrderResponseSchema = z.object({
  id: z.string(),
  status: z.string(),
  restaurantId: z.string(),
  subtotal: z.number(),
  deliveryFee: z.number(),
  total: z.number(),
  deliveryAddress: z.string(),
  estimatedDeliveryAt: z.string().nullable(),
  items: z.array(orderItemResponseSchema),
  createdAt: z.string(),
});

/**
 * MCP-facing order shape: the service order response minus delivery
 * coordinates, which tool clients do not need.
 */
export const mcpOrderResponseSchema = z.object({
  id: z.string(),
  status: z.string(),
  restaurant: restaurantResponseSchema,
  items: z.array(orderItemResponseSchema),
  subtotal: z.number(),
  deliveryFee: z.number(),
  total: z.number(),
  deliveryAddress: z.string(),
  estimatedDeliveryAt: z.string().nullable(),
  cancelledAt: z.string().nullable(),
  cancellationReason: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type McpOrderResponse = z.infer<typeof mcpOrderResponseSchema>;

export function toMcpOrderResponse(
  order: ServiceOrderResponse,
): McpOrderResponse {
  return {
    id: order.id,
    status: order.status,
    restaurant: order.restaurant,
    items: order.items,
    subtotal: order.subtotal,
    deliveryFee: order.deliveryFee,
    total: order.total,
    deliveryAddress: order.deliveryAddress,
    estimatedDeliveryAt: order.estimatedDeliveryAt,
    cancelledAt: order.cancelledAt,
    cancellationReason: order.cancellationReason,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
  };
}
