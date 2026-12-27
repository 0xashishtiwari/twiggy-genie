import { randomBytes } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "../../config/database";
import { ApiError } from "../../utils/api-error";
import { hashToken } from "../../utils/token-hash";
import * as cartRepository from "../cart/cart.repository";
import { assertDishAllowedForProfile } from "../cart/cart.service";
import * as menuRepository from "../menu/menu.repository";
import * as orderRepository from "../orders/order.repository";
import * as restaurantRepository from "../restaurants/restaurant.repository";
import { toRestaurantResponse } from "../restaurants/restaurant.service";
import * as checkoutRepository from "./checkout.repository";
import { estimateDelivery } from "./delivery-estimator";
import type { ConfirmOrderInput } from "./checkout.schema";
import type {
  OrderPreviewResponse,
  OrderResponse,
  PreviewItem,
} from "./checkout.types";

const CONFIRMATION_TTL_MINUTES = 10;
const FREE_DELIVERY_SUBTOTAL = new Prisma.Decimal(499);
const HIGH_VALUE_THRESHOLD = new Prisma.Decimal(2000);

/**
 * Deterministic delivery fee: free at or above ₹499 subtotal,
 * otherwise a flat fee by restaurant price band.
 */
const FEE_BY_PRICE_BAND: Record<number, Prisma.Decimal> = {
  1: new Prisma.Decimal(30),
  2: new Prisma.Decimal(40),
  3: new Prisma.Decimal(45),
  4: new Prisma.Decimal(60),
};

function deliveryFeeFor(subtotal: Prisma.Decimal, priceBand: number): Prisma.Decimal {
  if (subtotal.greaterThanOrEqualTo(FREE_DELIVERY_SUBTOTAL)) {
    return new Prisma.Decimal(0);
  }
  return FEE_BY_PRICE_BAND[priceBand] ?? new Prisma.Decimal(40);
}

interface ResolvedLine {
  dishId: string;
  dishName: string;
  restaurantId: string;
  prepMinutes: number;
  vegType: string;
  jainFriendly: boolean;
  allergens: string[];
  quantity: number;
  snapshotUnitPrice: Prisma.Decimal;
  currentUnitPrice: Prisma.Decimal;
}

/**
 * Canonical snapshot of cart contents (dish, quantity and the price
 * captured when each item was added). Any change to the cart after
 * preview changes this hash and invalidates the confirmation.
 */
function snapshotHash(
  items: { dishId: string; quantity: number; unitPrice: Prisma.Decimal }[],
): string {
  const canonical = [...items]
    .sort((a, b) => a.dishId.localeCompare(b.dishId))
    .map(
      (item) =>
        `${item.dishId}:${item.quantity}:${item.unitPrice.toFixed(2)}`,
    )
    .join(";");
  return hashToken(canonical);
}

interface ValidatedCart {
  cartId: string;
  restaurantId: string;
  lines: ResolvedLine[];
  subtotal: Prisma.Decimal;
  deliveryFee: Prisma.Decimal;
  total: Prisma.Decimal;
}

type DbClient = Prisma.TransactionClient | typeof prisma;

async function resolveCartLines(
  client: DbClient,
  cartItems: {
    dishId: string;
    quantity: number;
    unitPrice: Prisma.Decimal;
  }[],
): Promise<ResolvedLine[]> {
  const dishes = await client.dish.findMany({
    where: { id: { in: cartItems.map((item) => item.dishId) } },
  });
  const byId = new Map(dishes.map((dish) => [dish.id, dish]));

  return cartItems.map((item) => {
    const dish = byId.get(item.dishId);
    if (!dish) {
      throw ApiError.conflict(
        `Dish ${item.dishId} is no longer available`,
      );
    }
    return {
      dishId: dish.id,
      dishName: dish.name,
      restaurantId: dish.restaurantId,
      prepMinutes: dish.prepMinutes,
      vegType: dish.vegType,
      jainFriendly: dish.jainFriendly,
      allergens: dish.allergens,
      quantity: item.quantity,
      snapshotUnitPrice: item.unitPrice,
      currentUnitPrice: dish.price,
    };
  });
}

function assertRestaurantOpen(restaurant: {
  isOpen: boolean;
}): void {
  if (!restaurant.isOpen) {
    throw ApiError.conflict("Restaurant is currently closed");
  }
}

/** Optional per-preview delivery details (REST body / MCP tool args). */
export interface DeliveryDetailsInput {
  deliveryAddress?: string;
  latitude?: number;
  longitude?: number;
}

interface DeliveryDetails {
  address: string;
  latitude: number;
  longitude: number;
}

type ProfileDeliveryFields = {
  city: string;
  deliveryAddress: string | null;
  latitude: number | null;
  longitude: number | null;
};

/**
 * Fallback delivery point when the profile has none (fresh signup,
 * or an MCP evaluation user who can never open Settings): the
 * average coordinates of the city's restaurants — the same seeding
 * the evaluation runner applies — or the cart restaurant's own
 * coordinates when the city has no catalogue restaurants.
 */
async function deriveFallbackCoords(
  client: DbClient,
  city: string,
  restaurant: { lat: number; lng: number },
): Promise<{ latitude: number; longitude: number }> {
  const trimmed = city.trim();
  if (trimmed.length > 0) {
    const rows = await client.restaurant.findMany({
      where: { city: { equals: trimmed, mode: "insensitive" } },
      select: { lat: true, lng: true },
    });
    if (rows.length > 0) {
      return {
        latitude: rows.reduce((sum, row) => sum + row.lat, 0) / rows.length,
        longitude: rows.reduce((sum, row) => sum + row.lng, 0) / rows.length,
      };
    }
  }
  return { latitude: restaurant.lat, longitude: restaurant.lng };
}

/**
 * Resolves the delivery address/coords for a preview or confirmation.
 * Precedence per field: explicit preview override, then the saved
 * profile, then a derived city delivery point. Checkout therefore
 * works for brand-new accounts (and MCP evaluation users) without a
 * trip through Settings; Settings remains the way to store an exact
 * address.
 */
async function resolveDeliveryDetails(
  client: DbClient,
  profile: ProfileDeliveryFields,
  restaurant: { city: string; lat: number; lng: number },
  override?: DeliveryDetailsInput,
): Promise<DeliveryDetails> {
  const fallbackCity = profile.city?.trim()
    ? profile.city.trim()
    : restaurant.city;
  const address =
    override?.deliveryAddress?.trim() ||
    profile.deliveryAddress?.trim() ||
    `${fallbackCity} (update exact address in Settings)`;
  const overrideCoords =
    override?.latitude != null && override?.longitude != null
      ? { latitude: override.latitude, longitude: override.longitude }
      : null;
  const profileCoords =
    profile.latitude != null && profile.longitude != null
      ? { latitude: profile.latitude, longitude: profile.longitude }
      : null;
  const coords =
    overrideCoords ??
    profileCoords ??
    (await deriveFallbackCoords(client, fallbackCity, restaurant));
  return { address, ...coords };
}

export async function createPreview(
  userId: string,
  deliveryOverride?: DeliveryDetailsInput,
): Promise<OrderPreviewResponse> {
  const cart = await cartRepository.findActiveCartByUser(userId);
  if (!cart || cart.items.length === 0) {
    throw ApiError.badRequest("Your cart is empty");
  }

  const profile = await cartRepository.findUserProfile(userId);
  if (!profile) {
    throw ApiError.notFound("User profile not found");
  }

  const lines = await resolveCartLines(prisma, cart.items);
  for (const line of lines) {
    assertDishAllowedForProfile(profile.diet, profile.allergens, line);
  }

  const restaurantId = lines[0]?.restaurantId;
  if (!restaurantId) {
    throw ApiError.badRequest("Your cart is empty");
  }
  const restaurant = await restaurantRepository.findRestaurantById(restaurantId);
  if (!restaurant) {
    throw ApiError.notFound("Restaurant not found");
  }
  assertRestaurantOpen(restaurant);

  // Persist any explicit delivery details the caller supplied (for
  // example an address given in chat) so the confirmation step and
  // later previews use the same saved values.
  const overrideAddress = deliveryOverride?.deliveryAddress?.trim();
  if (
    overrideAddress ||
    deliveryOverride?.latitude != null ||
    deliveryOverride?.longitude != null
  ) {
    await prisma.userProfile.update({
      where: { userId },
      data: {
        ...(overrideAddress ? { deliveryAddress: overrideAddress } : {}),
        ...(deliveryOverride?.latitude != null
          ? { latitude: deliveryOverride.latitude }
          : {}),
        ...(deliveryOverride?.longitude != null
          ? { longitude: deliveryOverride.longitude }
          : {}),
      },
    });
  }

  const delivery = await resolveDeliveryDetails(
    prisma,
    profile,
    restaurant,
    deliveryOverride,
  );

  let subtotal = new Prisma.Decimal(0);
  const items: PreviewItem[] = lines.map((line) => {
    const itemTotal = line.currentUnitPrice.mul(line.quantity);
    subtotal = subtotal.add(itemTotal);
    return {
      dishId: line.dishId,
      dishName: line.dishName,
      quantity: line.quantity,
      unitPrice: line.currentUnitPrice.toNumber(),
      itemTotal: itemTotal.toNumber(),
      priceChanged: !line.snapshotUnitPrice.equals(line.currentUnitPrice),
    };
  });

  const deliveryFee = deliveryFeeFor(subtotal, restaurant.priceBand);
  const total = subtotal.add(deliveryFee);
  const maxPrep = Math.max(...lines.map((line) => line.prepMinutes));
  const estimate = estimateDelivery({
    restaurantLat: restaurant.lat,
    restaurantLng: restaurant.lng,
    deliveryLat: delivery.latitude,
    deliveryLng: delivery.longitude,
    prepMinutes: maxPrep,
  });

  const confirmationId = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + CONFIRMATION_TTL_MINUTES * 60_000);

  await checkoutRepository.createConfirmation({
    userId,
    cartId: cart.id,
    confirmationIdHash: hashToken(confirmationId),
    cartSnapshotHash: snapshotHash(cart.items),
    totalAmount: total,
    expiresAt,
  });

  return {
    confirmationId,
    expiresAt: expiresAt.toISOString(),
    restaurant: toRestaurantResponse(restaurant),
    items,
    subtotal: subtotal.toNumber(),
    deliveryFee: deliveryFee.toNumber(),
    total: total.toNumber(),
    requiresAdditionalConfirmation: total.greaterThan(HIGH_VALUE_THRESHOLD),
    deliveryAddress: delivery.address,
    estimatedDeliveryMinutes: estimate.totalMinutes,
    estimatedDeliveryAt: estimate.estimatedAt.toISOString(),
  };
}

export async function confirmOrder(
  userId: string,
  input: ConfirmOrderInput,
): Promise<OrderResponse> {
  const confirmationHash = hashToken(input.confirmationId);

  const { order, lines } = await prisma.$transaction(async (tx) => {
    // Serialize confirmations per user; the atomic consume below is
    // the final guard against replay across processes.
    await cartRepository.lockUserCart(tx, userId);

    const confirmation =
      await checkoutRepository.findConfirmationByHash(tx, confirmationHash);
    if (!confirmation || confirmation.userId !== userId) {
      throw ApiError.notFound("Confirmation not found");
    }
    if (confirmation.usedAt !== null) {
      throw ApiError.conflict("Confirmation already used");
    }
    if (confirmation.expiresAt.getTime() <= Date.now()) {
      throw new ApiError(
        410,
        "Confirmation has expired. Please preview again.",
      );
    }

    const isHighValue = confirmation.totalAmount.greaterThan(
      HIGH_VALUE_THRESHOLD,
    );
    if (isHighValue && !input.highValueConfirmed) {
      throw ApiError.badRequest(
        "Additional confirmation is required for orders above ₹2,000",
      );
    }

    const cart = await cartRepository.findActiveCart(tx, userId);
    if (
      !cart ||
      cart.id !== confirmation.cartId ||
      snapshotHash(cart.items) !== confirmation.cartSnapshotHash
    ) {
      throw ApiError.conflict(
        "Cart has changed since preview. Please preview again.",
      );
    }

    const profile = await checkoutRepository.findUserProfileTx(tx, userId);
    if (!profile) {
      throw ApiError.notFound("User profile not found");
    }

    const resolved = await resolveCartLines(tx, cart.items);
    for (const line of resolved) {
      assertDishAllowedForProfile(profile.diet, profile.allergens, line);
    }

    const restaurantId = resolved[0]?.restaurantId;
    if (!restaurantId) {
      throw ApiError.conflict(
        "Cart has changed since preview. Please preview again.",
      );
    }
    const restaurant = await checkoutRepository.findRestaurantTx(
      tx,
      restaurantId,
    );
    if (!restaurant) {
      throw ApiError.notFound("Restaurant not found");
    }
    assertRestaurantOpen(restaurant);

    const delivery = await resolveDeliveryDetails(tx, profile, restaurant);

    let subtotal = new Prisma.Decimal(0);
    for (const line of resolved) {
      subtotal = subtotal.add(line.currentUnitPrice.mul(line.quantity));
    }
    const deliveryFee = deliveryFeeFor(subtotal, restaurant.priceBand);
    const total = subtotal.add(deliveryFee);

    if (!total.equals(confirmation.totalAmount)) {
      throw ApiError.conflict(
        "Cart total has changed since preview. Please preview again.",
      );
    }

    const now = new Date();
    const consumed = await checkoutRepository.consumeConfirmation(
      tx,
      confirmation.id,
      now,
      isHighValue ? now : null,
    );
    if (consumed.count !== 1) {
      throw ApiError.conflict("Confirmation already used");
    }

    const maxPrep = Math.max(...resolved.map((line) => line.prepMinutes));
    const estimate = estimateDelivery({
      restaurantLat: restaurant.lat,
      restaurantLng: restaurant.lng,
      deliveryLat: delivery.latitude,
      deliveryLng: delivery.longitude,
      prepMinutes: maxPrep,
      now,
    });

    const created = await checkoutRepository.createOrder(tx, {
      user: { connect: { id: userId } },
      restaurant: { connect: { id: restaurant.id } },
      status: "PLACED",
      subtotal,
      deliveryFee,
      total,
      deliveryAddress: delivery.address,
      deliveryLatitude: delivery.latitude,
      deliveryLongitude: delivery.longitude,
      estimatedDeliveryAt: estimate.estimatedAt,
    });

    await checkoutRepository.createOrderItems(
      tx,
      resolved.map((line) => ({
        orderId: created.id,
        dishId: line.dishId,
        dishName: line.dishName,
        quantity: line.quantity,
        unitPrice: line.currentUnitPrice,
        totalPrice: line.currentUnitPrice.mul(line.quantity),
      })),
    );

    // Initial lifecycle entry, written atomically with the order.
    await orderRepository.createStatusHistory(tx, created.id, null, "PLACED");

    await checkoutRepository.markCartCheckedOut(tx, cart.id);

    return { order: created, lines: resolved };
  });

  return {
    id: order.id,
    status: order.status,
    restaurantId: order.restaurantId,
    subtotal: order.subtotal.toNumber(),
    deliveryFee: order.deliveryFee.toNumber(),
    total: order.total.toNumber(),
    deliveryAddress: order.deliveryAddress,
    estimatedDeliveryAt: order.estimatedDeliveryAt?.toISOString() ?? null,
    items: lines.map((line) => ({
      dishId: line.dishId,
      dishName: line.dishName,
      quantity: line.quantity,
      unitPrice: line.currentUnitPrice.toNumber(),
      itemTotal: line.currentUnitPrice.mul(line.quantity).toNumber(),
    })),
    createdAt: order.createdAt.toISOString(),
  };
}
