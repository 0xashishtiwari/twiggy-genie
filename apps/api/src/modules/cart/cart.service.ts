import { Prisma } from "@prisma/client";
import { prisma } from "../../config/database";
import { ApiError } from "../../utils/api-error";
import { withDbRetry } from "../../utils/db-retry";
import * as menuRepository from "../menu/menu.repository";
import * as restaurantRepository from "../restaurants/restaurant.repository";
import {
  toRestaurantResponse,
  type RestaurantResponse,
} from "../restaurants/restaurant.service";
import * as cartRepository from "./cart.repository";
import { MAX_QUANTITY_PER_DISH } from "./cart.schema";
import type {
  AddToCartInput,
  UpdateCartItemQuantityInput,
} from "./cart.schema";
import type { CartResponse } from "./cart.types";

const EMPTY_CART: CartResponse = {
  id: null,
  restaurant: null,
  items: [],
  subtotal: 0,
  totalItemCount: 0,
};

/**
 * Enforces the signed-in user's dietary profile against a dish.
 * Declared allergens are matched case-insensitively; dishes with no
 * declared allergens in the dataset are not proof of safety for a
 * real allergy, they simply declare none.
 */
export function assertDishAllowedForProfile(
  diet: string,
  profileAllergens: string[],
  dish: { vegType: string; jainFriendly: boolean; allergens: string[] },
): void {
  if (diet === "VEG" && dish.vegType !== "VEG") {
    throw ApiError.forbidden("Dish does not match your vegetarian preference");
  }
  if (diet === "JAIN" && (dish.vegType !== "VEG" || !dish.jainFriendly)) {
    throw ApiError.forbidden("Dish does not match your Jain preference");
  }
  if (diet === "EGGETARIAN" && dish.vegType === "NONVEG") {
    throw ApiError.forbidden("Dish does not match your eggetarian preference");
  }

  const declared = dish.allergens.map((entry) => entry.toLowerCase());
  const hits = profileAllergens.filter((entry) =>
    declared.includes(entry.toLowerCase()),
  );
  if (hits.length > 0) {
    throw ApiError.forbidden(
      `Dish contains allergen(s) from your profile: ${hits.join(", ")}`,
    );
  }
}

async function buildCartResponse(userId: string): Promise<CartResponse> {
  const cart = await withDbRetry(() =>
    cartRepository.findActiveCartByUser(userId),
  );
  if (!cart || cart.items.length === 0) {
    return cart
      ? { id: cart.id, restaurant: null, items: [], subtotal: 0, totalItemCount: 0 }
      : EMPTY_CART;
  }

  const dishes = await menuRepository.findDishesByIds(
    cart.items.map((item) => item.dishId),
  );
  const dishById = new Map(dishes.map((dish) => [dish.id, dish]));

  let restaurant: RestaurantResponse | null = null;
  const firstDish = dishes[0];
  if (firstDish) {
    const row = await restaurantRepository.findRestaurantById(
      firstDish.restaurantId,
    );
    restaurant = row ? toRestaurantResponse(row) : null;
  }

  let subtotal = new Prisma.Decimal(0);
  let totalItemCount = 0;
  const items = cart.items.map((item) => {
    const itemTotal = item.unitPrice.mul(item.quantity);
    subtotal = subtotal.add(itemTotal);
    totalItemCount += item.quantity;
    return {
      id: item.id,
      dishId: item.dishId,
      dishName: dishById.get(item.dishId)?.name ?? item.dishId,
      quantity: item.quantity,
      unitPrice: item.unitPrice.toNumber(),
      itemTotal: itemTotal.toNumber(),
    };
  });

  return {
    id: cart.id,
    restaurant,
    items,
    subtotal: subtotal.toNumber(),
    totalItemCount,
  };
}

export async function getCart(userId: string): Promise<CartResponse> {
  return buildCartResponse(userId);
}

export async function addItem(
  userId: string,
  input: AddToCartInput,
): Promise<CartResponse> {
  const dish = await menuRepository.findDishById(input.dishId);
  if (!dish) {
    throw ApiError.notFound("Dish not found");
  }

  const restaurant = await restaurantRepository.findRestaurantById(
    dish.restaurantId,
  );
  if (!restaurant) {
    throw ApiError.notFound("Restaurant not found");
  }
  if (!restaurant.isOpen) {
    throw ApiError.conflict("Restaurant is currently closed");
  }

  const profile = await cartRepository.findUserProfile(userId);
  if (!profile) {
    throw ApiError.notFound("User profile not found");
  }
  assertDishAllowedForProfile(profile.diet, profile.allergens, dish);

  await prisma.$transaction(async (tx) => {
    await cartRepository.lockUserCart(tx, userId);

    let cart = await cartRepository.findActiveCart(tx, userId);
    if (!cart) {
      cart = { ...(await cartRepository.createCart(tx, userId)), items: [] };
    } else if (cart.items.length > 0) {
      const existingDishes = await cartRepository.listDishesByIds(
        tx,
        cart.items.map((item) => item.dishId),
      );
      const otherRestaurant = existingDishes.some(
        (existing) => existing.restaurantId !== dish.restaurantId,
      );
      if (otherRestaurant) {
        throw ApiError.conflict(
          "Cart already contains dishes from another restaurant. Clear the cart first.",
        );
      }
    }

    const existingItem = cart.items.find((item) => item.dishId === dish.id);
    if (
      existingItem &&
      existingItem.quantity + input.quantity > MAX_QUANTITY_PER_DISH
    ) {
      throw ApiError.badRequest(
        `Quantity cannot exceed ${MAX_QUANTITY_PER_DISH} per dish`,
      );
    }

    // unitPrice is always the server-side catalogue price.
    await cartRepository.upsertCartItem(
      tx,
      cart.id,
      dish.id,
      input.quantity,
      dish.price,
    );
  });

  return buildCartResponse(userId);
}

async function loadOwnedItem(userId: string, itemId: string) {
  const item = await cartRepository.findCartItemWithCart(prisma, itemId);
  if (!item || item.cart.userId !== userId) {
    // Same 404 for missing and other users' items: ownership of a
    // cart row is never leaked across users.
    throw ApiError.notFound("Cart item not found");
  }
  return item;
}

export async function updateItemQuantity(
  userId: string,
  itemId: string,
  input: UpdateCartItemQuantityInput,
): Promise<CartResponse> {
  await loadOwnedItem(userId, itemId);

  await prisma.$transaction(async (tx) => {
    await cartRepository.lockUserCart(tx, userId);
    const fresh = await cartRepository.findCartItemWithCart(tx, itemId);
    if (!fresh || fresh.cart.userId !== userId) {
      throw ApiError.notFound("Cart item not found");
    }
    await cartRepository.updateCartItemQuantity(tx, itemId, input.quantity);
  });

  return buildCartResponse(userId);
}

export async function removeItem(
  userId: string,
  itemId: string,
): Promise<CartResponse> {
  await loadOwnedItem(userId, itemId);

  await prisma.$transaction(async (tx) => {
    await cartRepository.lockUserCart(tx, userId);
    const fresh = await cartRepository.findCartItemWithCart(tx, itemId);
    if (!fresh || fresh.cart.userId !== userId) {
      throw ApiError.notFound("Cart item not found");
    }
    await cartRepository.deleteCartItem(tx, itemId);
  });

  return buildCartResponse(userId);
}

export async function clearCart(userId: string): Promise<CartResponse> {
  await prisma.$transaction(async (tx) => {
    await cartRepository.lockUserCart(tx, userId);
    const cart = await cartRepository.findActiveCart(tx, userId);
    if (cart) {
      await cartRepository.deleteCartItems(tx, cart.id);
    }
  });

  return buildCartResponse(userId);
}
