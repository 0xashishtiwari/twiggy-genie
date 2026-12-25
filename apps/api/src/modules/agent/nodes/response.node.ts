import { AIMessage } from "@langchain/core/messages";
import type { RunnableConfig } from "@langchain/core/runnables";
import type { AgentStateType } from "../agent.state";
import { runtimeFromConfig, type PendingPreviewFacts } from "../agent.types";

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
 */
export function templateResponse(state: AgentStateType): string {
  const facts = state.turnFacts;
  switch (state.turnOutcome) {
    case "clarification":
      return (
        state.pendingClarification ??
        "Could you tell me what you'd like to eat?"
      );
    case "no_match":
      return (
        state.pendingClarification ??
        "I couldn't find a dish matching your preferences right now."
      );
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
    case "restaurants_found": {
      const restaurants = facts["restaurants"] as
        { name: string; cuisine: string; rating: number }[] | undefined;
      if (!restaurants || restaurants.length === 0) {
        return "I couldn't find an open restaurant matching that right now.";
      }
      const lines = restaurants.map(
        (r) => `- ${r.name} (${r.cuisine}, rating ${r.rating})`,
      );
      return `Here are open restaurants:\n${lines.join("\n")}\nTell me a restaurant or dish and I'll show its menu.`;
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
 * Final user-facing message. Uses the LLM to phrase the reply from
 * backend facts when configured (facts exclude credentials and
 * confirmation IDs); falls back to the exact template otherwise.
 */
export async function responseNode(
  state: AgentStateType,
  config?: RunnableConfig,
): Promise<Partial<AgentStateType>> {
  const { agentLlm } = runtimeFromConfig(config);
  let text: string | null = null;
  if (agentLlm) {
    try {
      const pendingWithoutId = state.pendingPreview
        ? { ...state.pendingPreview, confirmationId: undefined }
        : null;
      const factsJson = JSON.stringify({
        outcome: state.turnOutcome,
        facts: state.turnFacts,
        pendingClarification: state.pendingClarification,
        errorMessage: state.errorMessage,
        preview: pendingWithoutId,
        cart: state.cartSnapshot,
        profileDiet: state.profileDiet,
        allergens: state.effectiveAllergens,
      });
      const generated = await agentLlm.generateResponse({ factsJson });
      if (generated !== null && generated.trim().length > 0) {
        text = generated.trim().slice(0, 4000);
      }
    } catch {
      text = null;
    }
  }
  if (text === null) {
    text = templateResponse(state);
  }
  return { messages: [new AIMessage(text)] };
}
