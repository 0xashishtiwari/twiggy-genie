import { formatPrice } from "../utils";
import type {
  CartAction,
  Dish,
  EngineContext,
  EngineResult,
  Restaurant,
} from "../types";

const NUMBER_WORDS: Record<string, number> = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  a: 1,
  an: 1,
};

const ORDINALS: Record<string, number> = {
  first: 0,
  second: 1,
  third: 2,
  fourth: 3,
  fifth: 4,
  "1st": 0,
  "2nd": 1,
  "3rd": 2,
  "4th": 3,
};

const KEYWORD_ALIASES: Record<string, string[]> = {
  biryani: ["biryani"],
  pizza: ["pizza"],
  pasta: ["pasta"],
  burger: ["burger"],
  salad: ["salad"],
  healthy: ["healthy", "light", "bowl", "salad"],
  sweet: ["dessert", "sweet", "tiramisu", "gulab"],
  dessert: ["dessert", "sweet", "tiramisu", "gulab"],
  noodles: ["noodles"],
  momos: ["momos", "dim sum"],
  dumplings: ["momos", "dim sum"],
  dosa: ["dosa"],
  naan: ["naan"],
  chicken: ["chicken"],
  paneer: ["paneer"],
  dal: ["dal"],
  sushi: ["sushi"],
};

function normalize(text: string): string {
  return text.toLowerCase().replace(/[₹,]/g, " ").replace(/\s+/g, " ").trim();
}

function dishById(ctx: EngineContext, id: string): Dish | undefined {
  return ctx.dishes.find((d) => d.id === id);
}

function restaurantById(
  ctx: EngineContext,
  id: string,
): Restaurant | undefined {
  return ctx.restaurants.find((r) => r.id === id);
}

function scoreDish(dish: Dish, query: string, restaurants: Restaurant[]): number {
  const restaurant = restaurants.find((r) => r.id === dish.restaurantId);
  const haystack = [
    dish.name.toLowerCase(),
    dish.description.toLowerCase(),
    ...dish.tags,
    dish.isVegetarian ? "veg vegetarian" : "non veg nonveg meat",
    restaurant?.name.toLowerCase() ?? "",
    ...(restaurant?.cuisines.map((c) => c.toLowerCase()) ?? []),
  ].join(" ");

  let score = 0;
  const queryTokens = normalize(query).split(" ").filter(Boolean);
  for (const token of queryTokens) {
    if (token.length < 3) continue;
    if (haystack.includes(token)) score += 2;
    const aliases = KEYWORD_ALIASES[token];
    if (aliases) {
      for (const alias of aliases) {
        if (haystack.includes(alias)) score += 3;
      }
    }
  }
  return score;
}

function searchDishes(
  ctx: EngineContext,
  query: string,
  opts: { maxPrice?: number; vegOnly?: boolean } = {},
): Dish[] {
  const vegOnly = opts.vegOnly ?? ctx.vegOnly;
  const scored = ctx.dishes
    .filter((d) => (opts.maxPrice ? d.price <= opts.maxPrice : true))
    .filter((d) => (vegOnly && /veg|vegetarian|paneer|salad|healthy/i.test(query) ? d.isVegetarian : true))
    .map((d) => ({ dish: d, score: scoreDish(d, query, ctx.restaurants) }))
    .filter((r) => r.score > 0)
    .sort(
      (a, b) =>
        b.score - a.score ||
        Number(b.dish.isPopular ?? false) - Number(a.dish.isPopular ?? false) ||
        b.dish.rating - a.dish.rating ||
        a.dish.price - b.dish.price,
    );

  // Drop weak incidental matches so results stay on topic.
  const topScore = scored[0]?.score ?? 0;
  return scored.filter((r) => r.score >= Math.max(2, topScore * 0.45)).map((r) => r.dish);
}

function findNamedDish(input: string, dishes: Dish[]): Dish | undefined {
  const q = normalize(input);
  let best: Dish | undefined;
  let bestScore = 0;
  for (const dish of dishes) {
    const nameTokens = dish.name.toLowerCase().split(" ").filter((t) => t.length > 2);
    let score = 0;
    for (const token of nameTokens) {
      if (q.includes(token)) score += 2;
    }
    for (const tag of dish.tags) {
      if (q.includes(tag)) score += 2;
    }
    if (score > bestScore) {
      bestScore = score;
      best = dish;
    }
  }
  return bestScore >= 2 ? best : undefined;
}

function parsePriceCap(input: string): number | undefined {
  const match = input.replace(/,/g, "").match(/(\d{2,5})/);
  if (!match) return undefined;
  const value = Number(match[1]);
  return /under|below|less than|within|budget|max|cheaper/.test(input) ? value : undefined;
}

function parseQuantity(input: string): number | undefined {
  const digit = input.match(/\b(\d+)\b/);
  if (digit) {
    const n = Number(digit[1]);
    if (n >= 1 && n <= 20) return n;
  }
  for (const [word, value] of Object.entries(NUMBER_WORDS)) {
    if (new RegExp(`\\b${word}\\b`).test(input)) return value;
  }
  return undefined;
}

function parseOrdinalIndex(input: string): number | undefined {
  for (const [word, index] of Object.entries(ORDINALS)) {
    if (new RegExp(`\\b${word}\\b`).test(input)) return index;
  }
  return undefined;
}

function restaurantsForDishes(ctx: EngineContext, dishes: Dish[]): Restaurant[] {
  const seen = new Set<string>();
  const result: Restaurant[] = [];
  for (const dish of dishes) {
    if (seen.has(dish.restaurantId)) continue;
    seen.add(dish.restaurantId);
    const restaurant = restaurantById(ctx, dish.restaurantId);
    if (restaurant) result.push(restaurant);
  }
  return result.slice(0, 3);
}

function resultForDishes(
  ctx: EngineContext,
  dishes: Dish[],
  reply: string,
  toolSteps: string[],
  suggestions?: string[],
): EngineResult {
  return {
    reply,
    toolSteps,
    dishIds: dishes.slice(0, 6).map((d) => d.id),
    restaurantIds: restaurantsForDishes(ctx, dishes).map((r) => r.id),
    cartActions: [],
    suggestions,
  };
}

const DEFAULT_SUGGESTIONS = ["Add the first one", "Find something cheaper", "Preview my order"];

export function runChatEngine(rawInput: string, ctx: EngineContext): EngineResult {
  const input = normalize(rawInput);

  // Greetings
  if (/^(hi|hello|hey|namaste)\b/.test(input) || input === "hi" || input === "hello") {
    const popular = [...ctx.dishes].filter((d) => d.isPopular).sort((a, b) => b.rating - a.rating).slice(0, 3);
    return resultForDishes(
      ctx,
      popular,
      "Hello. Tell me what you are craving, with a budget if you have one. Here are a few popular dishes to start.",
      ["Understanding your craving"],
      DEFAULT_SUGGESTIONS,
    );
  }

  // Preview / checkout intent (never places an order automatically)
  if (/\b(preview|checkout|check out|review order|place order|confirm order|order now|buy)\b/.test(input)) {
    if (ctx.cartItems.length === 0) {
      return {
        reply: "Your cart is empty right now. Add something tasty first and I will get your order preview ready for you.",
        toolSteps: ["Checking your cart"],
        restaurantIds: [],
        dishIds: [],
        cartActions: [],
        suggestions: ["Show me popular dishes", "Find paneer under ₹300"],
      };
    }
    return {
      reply: "Your order preview is ready. Take a look whenever you are ready, nothing is placed until you confirm it yourself.",
      toolSteps: ["Checking your cart", "Preparing order preview"],
      restaurantIds: [],
      dishIds: [],
      cartActions: [],
      openPreview: true,
      suggestions: DEFAULT_SUGGESTIONS,
    };
  }

  // Clear cart
  if (/\b(clear cart|empty cart|remove everything|start over|start fresh)\b/.test(input)) {
    return {
      reply: "Done, I cleared your cart. We can start fresh whenever you like.",
      toolSteps: ["Updating your cart"],
      restaurantIds: [],
      dishIds: [],
      cartActions: [{ type: "clear" }],
      suggestions: ["Show me popular dishes"],
    };
  }

  // Change restaurant
  const restaurantMention = ctx.restaurants.find((r) =>
    new RegExp(r.name.toLowerCase().replace(/[^a-z ]/g, "").trim().split(" ")[0]!, "i").test(input),
  );
  const wantsRestaurantChange = /\b(change|switch|move|try|from|instead)\b/.test(input);
  if (restaurantMention && (wantsRestaurantChange || /\brestaurant\b/.test(input))) {
    const dishes = ctx.dishes.filter((d) => d.restaurantId === restaurantMention.id).slice(0, 4);
    return {
      reply: `Switched to ${restaurantMention.name}. Here is what they do best.${restaurantMention.id !== ctx.selectedRestaurantId && ctx.cartItems.length > 0 ? " Your cart will start fresh at this restaurant." : ""}`,
      toolSteps: ["Checking menu"],
      restaurantIds: [restaurantMention.id],
      dishIds: dishes.map((d) => d.id),
      cartActions: [
        {
          type: "selectRestaurant",
          restaurantId: restaurantMention.id,
          clearCart:
            restaurantMention.id !== ctx.selectedRestaurantId && ctx.cartItems.length > 0,
        },
      ],
      suggestions: [`Add the first dish from ${restaurantMention.name}`, "Find something cheaper"],
    };
  }

  // Remove intent
  if (/\b(remove|delete|take out|drop)\b/.test(input)) {
    const ordinal = parseOrdinalIndex(input);
    if (ordinal !== undefined && ctx.cartItems[ordinal]) {
      const target = ctx.cartItems[ordinal]!;
      const dish = dishById(ctx, target.dishId);
      const qtyText = /\bone\b|\b1\b/.test(input) && target.quantity > 1
        ? `I removed one ${dish?.name ?? "item"}. You still have ${target.quantity - 1} in your cart.`
        : `Removed ${dish?.name ?? "that item"} from your cart.`;
      return {
        reply: qtyText,
        toolSteps: ["Updating your cart"],
        restaurantIds: [],
        dishIds: [],
        cartActions: [/\bone\b|\b1\b/.test(input) && target.quantity > 1
          ? { type: "setQuantity", dishId: target.dishId, quantity: target.quantity - 1 }
          : { type: "remove", dishId: target.dishId }],
        suggestions: DEFAULT_SUGGESTIONS,
      };
    }
    const named = findNamedDish(input, ctx.cartItems.map((i) => dishById(ctx, i.dishId)).filter((d): d is Dish => Boolean(d)));
    if (named) {
      return {
        reply: `Removed ${named.name} from your cart.`,
        toolSteps: ["Updating your cart"],
        restaurantIds: [],
        dishIds: [],
        cartActions: [{ type: "remove", dishId: named.id }],
        suggestions: DEFAULT_SUGGESTIONS,
      };
    }
    if (ctx.cartItems.length > 0) {
      const dish = dishById(ctx, ctx.cartItems[0]!.dishId);
      return {
        reply: `I could not tell which item you meant. Your cart has ${ctx.cartItems.map((i) => dishById(ctx, i.dishId)?.name).filter(Boolean).join(", ")}.`,
        toolSteps: ["Checking your cart"],
        restaurantIds: [],
        dishIds: [],
        cartActions: [],
        suggestions: DEFAULT_SUGGESTIONS,
      };
      void dish;
    }
  }

  // Quantity change: "make it two", "make that 3", "quantity 2"
  const quantityOnly = /\b(make it|make that|quantity|qty|change to|set to|should be)\b/.test(input) || /^(\d+|one|two|three|four|five)\s*(please|items?)?$/.test(input.trim());
  if (quantityOnly) {
    const qty = parseQuantity(input);
    const ordinal = parseOrdinalIndex(input);
    const targetId =
      (ordinal !== undefined ? ctx.cartItems[ordinal]?.dishId : undefined) ??
      ctx.lastAddedDishId ??
      ctx.cartItems[0]?.dishId;
    if (qty !== undefined && targetId) {
      const dish = dishById(ctx, targetId);
      return {
        reply: qty === 0
          ? `Removed ${dish?.name ?? "that item"} from your cart.`
          : `Done. ${dish?.name ?? "That item"} is now quantity ${qty} in your cart.`,
        toolSteps: ["Updating your cart"],
        restaurantIds: [],
        dishIds: [],
        cartActions: [qty === 0 ? { type: "remove", dishId: targetId } : { type: "setQuantity", dishId: targetId, quantity: qty }],
        suggestions: ["Preview my order"],
      };
    }
  }

  // Add intent
  const wantsAdd = /\b(add|include|put|get me|i want|i will have|give me|one|two|some)\b/.test(input);
  const ordinal = parseOrdinalIndex(input);
  if (wantsAdd && (ordinal !== undefined || /\b(add|include|put)\b/.test(input))) {
    let dish: Dish | undefined;
    if (ordinal !== undefined && ctx.lastDishIds[ordinal]) {
      dish = dishById(ctx, ctx.lastDishIds[ordinal]!);
    }
    if (!dish) {
      dish = findNamedDish(input, ctx.dishes) ?? searchDishes(ctx, input)[0];
    }
    if (dish) {
      const qty = parseQuantity(input.replace(dish.name.toLowerCase(), " ")) ?? 1;
      const restaurant = restaurantById(ctx, dish.restaurantId);
      const alreadyOtherRestaurant =
        ctx.selectedRestaurantId && ctx.selectedRestaurantId !== dish.restaurantId && ctx.cartItems.length > 0;
      const actions: CartAction[] = [];
      if (alreadyOtherRestaurant) {
        actions.push({ type: "clear" });
      }
      actions.push({ type: "selectRestaurant", restaurantId: dish.restaurantId, clearCart: false });
      actions.push({ type: "add", dishId: dish.id, quantity: qty });
      return {
        reply: alreadyOtherRestaurant
          ? `Started a fresh cart at ${restaurant?.name ?? "that restaurant"} and added ${dish.name}, ${formatPrice(dish.price)}. You can preview your order whenever you are ready.`
          : `Added ${dish.name} from ${restaurant?.name ?? "the restaurant"} to your cart, ${qty > 1 ? `quantity ${qty}, ` : ""}${formatPrice(dish.price)}. Anything else you would like?`,
        toolSteps: ["Checking menu", "Updating your cart"],
        restaurantIds: restaurant ? [restaurant.id] : [],
        dishIds: [dish.id],
        cartActions: actions,
        suggestions: ["Make it two", "Add garlic naan", "Preview my order"],
      };
    }
  }

  // Conversational "make it two" referring to last added dish (handled above,
  // but also catch bare "two please" style follow ups)
  if (ctx.lastAddedDishId && /\b(two|2|double)\b/.test(input) && input.split(" ").length <= 5) {
    const dish = dishById(ctx, ctx.lastAddedDishId);
    return {
      reply: `Done. ${dish?.name ?? "That item"} is now quantity 2 in your cart.`,
      toolSteps: ["Updating your cart"],
      restaurantIds: [],
      dishIds: [],
      cartActions: [{ type: "setQuantity", dishId: ctx.lastAddedDishId, quantity: 2 }],
      suggestions: ["Preview my order"],
    };
  }

  // Cheaper follow up
  if (/\b(cheaper|lower price|less expensive|budget)\b/.test(input)) {
    const currentPrices = ctx.lastDishIds
      .map((id) => dishById(ctx, id)?.price)
      .filter((p): p is number => typeof p === "number");
    const cap = parsePriceCap(input) ?? (currentPrices.length ? Math.min(...currentPrices) - 1 : 249);
    const contextTags = new Set(
      ctx.lastDishIds
        .map((id) => dishById(ctx, id))
        .filter((d): d is Dish => Boolean(d))
        .flatMap((d) => d.tags.filter((t) => t !== "veg" && t !== "popular")),
    );
    const tagScore = (d: Dish) => d.tags.filter((t) => contextTags.has(t)).length;
    const dishes = ctx.dishes
      .filter((d) => d.price <= cap)
      .filter((d) => (ctx.vegOnly ? d.isVegetarian : true))
      .filter((d) => !ctx.lastDishIds.includes(d.id))
      .sort(
        (a, b) =>
          tagScore(b) - tagScore(a) || b.rating - a.rating || a.price - b.price,
      )
      .slice(0, 4);
    if (dishes.length > 0) {
      return resultForDishes(
        ctx,
        dishes,
        `Under ${formatPrice(cap)}, highest rated first. ${dishes[0]!.name} at ${formatPrice(dishes[0]!.price)} leads the list.`,
        ["Searching restaurants", "Finding better prices"],
        ["Add the first one", "Show me popular dishes"],
      );
    }
  }

  // Search with budget / veg / keyword
  const maxPrice = parsePriceCap(input);
  const searchQuery = input.replace(/\b(find|show|search|get|give|looking for|some|good|best)\b/g, " ").trim();
  const found = searchDishes(ctx, searchQuery || input, { maxPrice });
  if (found.length > 0) {
    const top = found.slice(0, 5);
    const first = top[0]!;
    const budgetNote = maxPrice ? ` under ${formatPrice(maxPrice)}` : "";
    return resultForDishes(
      ctx,
      top,
      `${top.length} match${top.length === 1 ? "" : "es"}${budgetNote}. First result: ${first.name} from ${restaurantById(ctx, first.restaurantId)?.name ?? "a nearby restaurant"}, ${formatPrice(first.price)}, rated ${first.rating}.`,
      ["Searching restaurants", "Checking menu"],
      ["Add the first one", "Find something cheaper", "Make it two"],
    );
  }

  // Restaurant name search fallback
  if (restaurantMention) {
    const dishes = ctx.dishes.filter((d) => d.restaurantId === restaurantMention.id).slice(0, 4);
    return resultForDishes(
      ctx,
      dishes,
      `Here is what ${restaurantMention.name} offers. It is rated ${restaurantMention.rating} and usually arrives in ${restaurantMention.etaMinutes}.`,
      ["Checking menu"],
      ["Add the first dish", "Find something cheaper"],
    );
  }

  // Fallback: popular picks
  const popular = [...ctx.dishes]
    .filter((d) => d.isPopular)
    .sort((a, b) => b.rating - a.rating)
    .slice(0, 4);
  return resultForDishes(
    ctx,
    popular,
    "No match for that yet. Here are popular dishes nearby. Name a cuisine, a dish, or a budget such as under ₹300 and I will narrow it down.",
    ["Searching restaurants"],
    DEFAULT_SUGGESTIONS,
  );
}
