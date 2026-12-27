import { AIMessage } from "@langchain/core/messages";
import type { RunnableConfig } from "@langchain/core/runnables";
import type { AgentStateType } from "../agent.state";
import { runtimeFromConfig, type PendingPreviewFacts } from "../agent.types";
import { safeWriter } from "./tool-execution.node";

/** Deterministic preview summary — numbers come verbatim from the backend preview. */
export function formatPreviewText(pending: PendingPreviewFacts): string {
  const lines = pending.items.map(
    (item) =>
      `- ${item.dishName} x${item.quantity} at ₹${item.unitPrice} = ₹${item.itemTotal}`,
  );
  let text =
    `Here's your order preview from ${pending.restaurantName}:\n` +
    `${lines.join("\n")}\n` +
    `Subtotal ₹${pending.subtotal} + delivery ₹${pending.deliveryFee} = ` +
    `total ₹${pending.total}. Estimated delivery in ` +
    `${pending.estimatedDeliveryMinutes} minutes to ${pending.deliveryAddress}. ` +
    `This preview expires at ${pending.expiresAt}.`;
  text += pending.requiresAdditionalConfirmation
    ? " Because the total is above ₹2,000, please explicitly confirm this exact total to place the order."
    : " Please confirm to place the order, or tell me what to change.";
  return text;
}

function str(facts: Record<string, unknown>, key: string): string | null {
  const value = facts[key];
  return typeof value === "string" && value.length > 0 ? value : null;
}

function num(facts: Record<string, unknown>, key: string): number | null {
  const value = facts[key];
  return typeof value === "number" ? value : null;
}

/**
 * Template response built only from backend facts in state. This is
 * the fallback whenever no LLM is configured or generation fails —
 * prices, totals and statuses are always exact backend values.
 * Conversational intents (greetings/identity) always use templates
 * so the introduction is reliably correct.
 */
export function templateResponse(state: AgentStateType): string {
  const facts = state.turnFacts;
  const generalKind = state.intent?.generalKind;

  if (
    state.intent?.action === "ASSISTANT_IDENTITY" ||
    generalKind === "identity"
  ) {
    return (
      "I'm Genie, Twiggy Genie's AI food assistant. I can find dishes from " +
      "real menus, check them against your diet, allergens and budget, build " +
      "your cart, and place your order only after you approve a preview. " +
      "Try: “Spicy paneer under ₹300, no peanuts.”"
    );
  }
  if (generalKind === "greeting") {
    return "Hi! I'm Genie. What are you in the mood for today?";
  }
  if (generalKind === "capabilities" || generalKind === "help") {
    return (
      "I can search restaurants and dishes, show menus, add items to your " +
      "cart, and track or cancel your orders. Tell me a dish, a craving or a " +
      "budget to start — for example, “dosa under ₹250”."
    );
  }
  if (generalKind === "thanks") {
    return "You're welcome! Anything else you'd like to order?";
  }

  switch (state.turnOutcome) {
    case "clarification":
      return (
        state.pendingClarification ??
        "Could you tell me what you'd like to eat?"
      );
    case "general":
      return "I can help you find food, manage your cart, or track an order. What sounds good?";
    case "dishes_found": {
      const alternatives = facts["alternatives"] === true;
      const query = str(facts, "query");
      const count = num(facts, "count");
      const restaurantCount = num(facts, "restaurantCount");
      const cap = num(facts, "maxPricePerItem");
      const highlight = facts["highlight"] as
        | { dishName?: unknown; restaurantName?: unknown; price?: unknown }
        | null
        | undefined;
      const highlightText =
        highlight &&
        typeof highlight.dishName === "string" &&
        typeof highlight.price === "number"
          ? ` ${highlight.dishName}` +
            (typeof highlight.restaurantName === "string"
              ? ` (${highlight.restaurantName})`
              : "") +
            ` at ₹${highlight.price} looks like a good choice.`
          : "";
      const foundText =
        count !== null
          ? `I found ${count} option${count === 1 ? "" : "s"}`
          : "I found some options";
      const fromText =
        restaurantCount !== null && restaurantCount > 0
          ? ` from ${restaurantCount} restaurant${restaurantCount === 1 ? "" : "s"}`
          : "";
      const capText = cap !== null ? ` under ₹${cap}` : "";
      const intro = alternatives
        ? `No exact match for ${query ?? "that"}, but ${foundText}${capText}${fromText} fit your preferences.${highlightText}`
        : `${foundText}${query ? ` for ${query}` : ""}${capText}${fromText}.${highlightText}`;
      return `${intro} Tap Add on any card, or tell me “add the second one”.`;
    }
    case "menu_found": {
      const restaurantName = str(facts, "restaurantName") ?? "That restaurant";
      const count = num(facts, "count") ?? 0;
      return `${restaurantName}'s menu — ${count} dish(es) shown below. Tap Add on a card or name a dish to add it.`;
    }
    case "restaurants_found": {
      const restaurants = facts["restaurants"] as
        | { restaurantName?: unknown; cuisine?: unknown; rating?: unknown }[]
        | undefined;
      if (!restaurants || restaurants.length === 0) {
        return "I couldn't find an open restaurant matching that right now.";
      }
      const lines = restaurants.map(
        (r) =>
          `- ${String(r.restaurantName ?? "Restaurant")} (${String(r.cuisine ?? "")}, rated ${String(r.rating ?? "")})`,
      );
      return `Here are open restaurants:\n${lines.join("\n")}\nTell me a restaurant or dish and I'll show its menu.`;
    }
    case "no_results": {
      const query = str(facts, "query") ?? "matching dishes";
      return (
        `I searched real menus but couldn't find ${query} that fits your ` +
        "diet, allergens and budget right now. Try a different dish, or tell " +
        "me a cuisine or budget and I'll look again."
      );
    }
    case "preference_updated": {
      const changed = facts["changedFields"];
      const labels = Array.isArray(changed)
        ? changed.filter((v): v is string => typeof v === "string")
        : [];
      return `Done — updated your preferences${labels.length > 0 ? ` (${labels.join(", ")})` : ""}. I'll use them from now on.`;
    }
    case "unsupported_cart_action":
      return "I can't remove items from this chat yet — use the − or trash buttons in your cart panel and it will update everywhere.";
    case "no_orders":
      return "You don't have any orders yet. Once you place one, I can track it here.";
    case "dish_added": {
      const dishName = str(facts, "dishName") ?? "That dish";
      const quantity = num(facts, "quantityAdded") ?? 1;
      const price = num(facts, "dishPrice");
      const subtotal = num(facts, "cartSubtotal");
      const restaurant = str(facts, "restaurantName");
      return (
        `Added ${quantity} x ${dishName}` +
        (price !== null ? ` at ₹${price}` : "") +
        (restaurant !== null ? ` from ${restaurant}` : "") +
        (subtotal !== null ? `. Cart subtotal is now ₹${subtotal}` : "") +
        `. Say "checkout" when you're ready to place the order.`
      );
    }
    case "already_in_cart": {
      const dishName = str(facts, "dishName") ?? "That dish";
      const quantity = num(facts, "quantity") ?? 1;
      return `You already have ${quantity} x ${dishName} in your cart.`;
    }
    case "cart_viewed": {
      const cart = state.cartSnapshot;
      if (!cart || cart.items.length === 0) {
        return "Your cart is empty. Tell me a dish and I'll add it.";
      }
      const lines = cart.items.map(
        (item) =>
          `- ${item.dishName} x${item.quantity} at ₹${item.unitPrice} = ₹${item.itemTotal}`,
      );
      return `Your cart (${cart.restaurantName ?? ""}) subtotal ₹${cart.subtotal}:\n${lines.join("\n")}`;
    }
    case "order_tracked": {
      const status = str(facts, "status") ?? "unknown";
      const eta = str(facts, "estimatedDeliveryAt");
      return (
        `Your order ${str(facts, "orderId") ?? ""} is ${status}.` +
        (eta !== null ? ` Estimated delivery at ${eta}.` : "")
      );
    }
    case "order_cancelled":
      return `Your order ${str(facts, "orderId") ?? ""} has been cancelled.`;
    case "order_placed": {
      const total = num(facts, "total");
      return (
        `Order placed successfully! Order ID: ${str(facts, "orderId") ?? ""}, ` +
        `status: ${str(facts, "status") ?? "PLACED"}` +
        (total !== null ? `, total ₹${total}` : "") +
        `. You can ask me to track it anytime.`
      );
    }
    case "usual_added": {
      const items = facts["items"] as
        { dishName?: unknown; quantity?: unknown }[] | undefined;
      const itemsText = (items ?? [])
        .map(
          (item) =>
            `${typeof item.quantity === "number" ? item.quantity : 1} × ${String(item.dishName ?? "dish")}`,
        )
        .join(", ");
      const subtotal = num(facts, "cartSubtotal");
      const times = num(facts, "orderCount");
      return (
        `Your usual from ${str(facts, "restaurantName") ?? "your favourite place"}` +
        (times !== null && times > 1
          ? ` (ordered ${times} times before)`
          : "") +
        (itemsText ? `: ${itemsText}. ` : ". ") +
        `Added to your cart${subtotal !== null ? ` — subtotal ₹${subtotal}` : ""}. ` +
        `Say "checkout" when you're ready.`
      );
    }
    case "no_usual":
      return "You don't have a usual yet — no past orders to remember. Order something you love first, then say \"my usual\" and I'll re-add it in one go.";
    case "approval_rejected":
      return "No problem — I haven't placed the order. Your cart is unchanged; say \"checkout\" when you're ready.";
    case "preview_ready":
      return state.pendingPreview !== null
        ? formatPreviewText(state.pendingPreview)
        : "Your order preview is ready. Please confirm to place it.";
    case "error":
    case "placement_failed":
      return state.errorMessage ?? "Sorry, that didn't work. Please try again.";
    default:
      return (
        state.pendingClarification ??
        "I can help you find a dish, manage your cart, or track an order. What would you like?"
      );
  }
}

/**
 * Final user-facing message built from backend facts. The base text
 * is always the deterministic template (exact numbers, instant);
 * recommendation outcomes additionally get a time-capped LLM
 * phrasing pass when configured, falling back to the template.
 * Everything else (greetings, identity, cart/order confirmations,
 * clarifications, errors) uses the template directly — a phrasing
 * round-trip there adds latency without adding information.
 */
/**
 * Every ₹ amount in a tool-loop reply must be a figure a tool
 * actually returned (dish prices, cart/order totals). A reply
 * quoting an invented price falls back to the template instead.
 */
function finalTextAmountsGrounded(state: AgentStateType, text: string): boolean {
  const amounts = [...text.matchAll(/₹\s*([\d,]+(?:\.\d+)?)/g)].map((m) =>
    Number((m[1] ?? "").replace(/,/g, "")),
  );
  if (amounts.length === 0) return true;
  const allowed = new Set<number>();
  const facts = state.turnFacts;
  const dishes = facts["dishes"] as { price?: unknown }[] | undefined;
  if (Array.isArray(dishes)) {
    for (const dish of dishes) {
      if (typeof dish?.price === "number") allowed.add(dish.price);
    }
  }
  for (const key of ["cartSubtotal", "total", "dishPrice", "subtotal", "deliveryFee"]) {
    const value = facts[key];
    if (typeof value === "number") allowed.add(value);
  }
  if (state.pendingPreview !== null) {
    allowed.add(state.pendingPreview.total);
    allowed.add(state.pendingPreview.subtotal);
    allowed.add(state.pendingPreview.deliveryFee);
    for (const item of state.pendingPreview.items) {
      allowed.add(item.unitPrice);
      allowed.add(item.itemTotal);
    }
  }
  if (state.cartSnapshot !== null) {
    allowed.add(state.cartSnapshot.subtotal);
    for (const item of state.cartSnapshot.items) {
      allowed.add(item.unitPrice);
      allowed.add(item.itemTotal);
    }
  }
  return amounts.every((amount) => allowed.has(amount));
}

/** Splits text into word-plus-trailing-space chunks whose
 * concatenation is exactly the original (streaming preserves it). */
function streamChunks(text: string): string[] {
  return text.match(/\S+\s*|\s+/g) ?? [text];
}

/**
 * Streams the final reply to the client as `message_delta` events
 * (word by word) while streaming, so the answer appears progressively
 * instead of all at once in `message_complete`. The concatenated
 * chunks are identical to the returned AIMessage text, so the
 * client's final replace is seamless. In non-streaming invocations
 * (approval resume) there is no writer and nothing is emitted.
 */
export async function responseNode(
  state: AgentStateType,
  config?: RunnableConfig,
): Promise<Partial<AgentStateType>> {
  let text = templateResponse(state);

  // Conditional phrasing pass: only recommendation outcomes benefit
  // from natural LLM wording ("why this dish fits you"). Everywhere
  // else the deterministic template is instant and exact. The call
  // is time-capped in the LLM layer and falls back to the template.
  const { agentLlm } = runtimeFromConfig(config);
  if (
    state.agentFinalText !== null &&
    state.agentFinalText.trim().length > 0 &&
    state.turnOutcome !== "error" &&
    state.turnOutcome !== "preview_ready" &&
    finalTextAmountsGrounded(state, state.agentFinalText)
  ) {
    // Tool-loop reply: the model wrote from real tool results.
    // The amount guard above rejects replies quoting prices that
    // no tool returned; grounded replies stream as-is.
    text = state.agentFinalText.trim().slice(0, 4000);
  } else if (
    agentLlm !== null &&
    (state.turnOutcome === "dishes_found" ||
      state.turnOutcome === "restaurants_found")
  ) {
    try {
      const factsJson = JSON.stringify({
        outcome: state.turnOutcome,
        facts: state.turnFacts,
        profileDiet: state.profileDiet,
        allergens: state.effectiveAllergens,
      });
      const generated = await agentLlm.generateResponse({ factsJson });
      if (generated !== null && generated.trim().length > 0) {
        text = generated.trim().slice(0, 4000);
      }
    } catch {
      // keep template text
    }
  }
  // Preference memory nudge: on general conversation turns, remind
  // the user of their usual so it is one tap/word away.
  const usual = state.usualFacts;
  if (
    state.intent?.action === "GENERAL_CONVERSATION" &&
    usual !== null &&
    usual.items.length > 0
  ) {
    const items = usual.items
      .slice(0, 3)
      .map((item) => `${item.quantity} × ${item.dishName}`)
      .join(", ");
    const more =
      usual.items.length > 3 ? ` +${usual.items.length - 3} more` : "";
    text += `\n\nYour usual from ${usual.restaurantName}: ${items}${more} — say "my usual" and I'll add it to your cart.`;
  }
  const writer = safeWriter();
  if (writer !== null) {
    for (const chunk of streamChunks(text)) {
      writer({ type: "message_delta", text: chunk });
    }
  }
  return { messages: [new AIMessage(text)] };
}
