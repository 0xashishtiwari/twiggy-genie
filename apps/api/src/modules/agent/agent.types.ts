import type { DynamicStructuredTool } from "@langchain/core/tools";
import { z } from "zod";

/**
 * Structured intent extracted from a user message. The LLM proposes
 * this; backend validation (profile merge, quantity clamps) decides
 * what is actually executed. The LLM never supplies prices,
 * availability, or approval — those come from backend services.
 */
export const INTENT_ACTIONS = [
  "GENERAL_CONVERSATION",
  "ASSISTANT_IDENTITY",
  "FOOD_DISCOVERY",
  "RESTAURANT_DISCOVERY",
  "MENU_LOOKUP",
  "CART_VIEW",
  "CART_MODIFICATION",
  "ORDER_PREVIEW",
  "ORDER_APPROVAL",
  "ORDER_TRACKING",
  "ORDER_CANCELLATION",
  "USUAL_ORDER",
  "PREFERENCE_UPDATE",
  "CLARIFICATION",
] as const;

export const intentActionSchema = z.enum(INTENT_ACTIONS);

export const GENERAL_KINDS = [
  "greeting",
  "identity",
  "capabilities",
  "thanks",
  "help",
  "other",
] as const;
export type GeneralKind = (typeof GENERAL_KINDS)[number];

export const SPICE_PREFERENCES = ["mild", "medium", "hot"] as const;
export type SpicePreference = (typeof SPICE_PREFERENCES)[number];

export const intentExtractionSchema = z.object({
  action: intentActionSchema,
  city: z.string().trim().min(1).max(100).optional(),
  cuisine: z.string().trim().min(1).max(100).optional(),
  dishSearch: z.string().trim().min(1).max(100).optional(),
  quantity: z.number().int().min(1).max(20).optional(),
  /** "total" = desired final quantity in cart; "additional" = add this many. */
  quantityMode: z.enum(["additional", "total"]).optional(),
  /** Per-item price cap in rupees, only when the user stated one. */
  maxPricePerItem: z.number().int().min(0).max(100_000).optional(),
  spicePreference: z.enum(SPICE_PREFERENCES).optional(),
  etaMinutes: z.number().int().min(1).max(1440).optional(),
  restaurantName: z.string().trim().min(1).max(120).optional(),
  restaurantId: z.string().trim().min(1).max(50).optional(),
  dishId: z.string().trim().min(1).max(50).optional(),
  orderId: z.string().uuid().optional(),
  allergensToAvoid: z
    .array(z.string().trim().min(1).max(50))
    .max(20)
    .optional(),
  /** True when an essential choice is missing/ambiguous. */
  unclear: z.boolean().optional(),
  /** Sub-kind for GENERAL_CONVERSATION / ASSISTANT_IDENTITY. */
  generalKind: z.enum(GENERAL_KINDS).optional(),
  /** 1-based ordinal referent ("the second one"). */
  ordinal: z.number().int().min(1).max(9).optional(),
  /** For CART_MODIFICATION when the user asks to remove/clear. */
  cartOperation: z.enum(["add", "remove", "clear", "set_quantity"]).optional(),
  /** For PREFERENCE_UPDATE / profile merges. */
  diet: z.enum(["veg", "nonveg", "jain", "eggetarian"]).optional(),
  /** One-line plain-language goal summary (logging/observability only;
   * never executed from). */
  userGoal: z.string().trim().min(1).max(200).optional(),
  /** Dish ids the user has already been shown and does not want repeated
   * ("show me more"). Set deterministically by the understanding node
   * from conversation state, never invented by the LLM. */
  excludeDishIds: z.array(z.string().trim().min(1).max(50)).max(20).optional(),
  /** User asked for Jain food in this request (search constraint). */
  jainOnly: z.boolean().optional(),
  budget: z.number().int().min(0).max(100_000).optional(),
});

export type IntentExtraction = z.infer<typeof intentExtractionSchema>;
export type IntentAction = z.infer<typeof intentActionSchema>;

export interface CartItemFacts {
  dishId: string;
  dishName: string;
  quantity: number;
  unitPrice: number;
  itemTotal: number;
}

export interface CartSnapshotFacts {
  restaurantId: string | null;
  restaurantName: string | null;
  items: CartItemFacts[];
  subtotal: number;
  totalItemCount: number;
}

export interface PendingPreviewFacts {
  confirmationId: string;
  expiresAt: string;
  restaurantId: string;
  restaurantName: string;
  items: (CartItemFacts & { priceChanged: boolean })[];
  subtotal: number;
  deliveryFee: number;
  total: number;
  requiresAdditionalConfirmation: boolean;
  deliveryAddress: string;
  estimatedDeliveryMinutes: number;
}

export interface UsualItemFacts {
  dishId: string;
  dishName: string;
  quantity: number;
  unitPrice: number;
}

/**
 * Preference memory distilled from past orders: the latest order at
 * the user's most frequently ordered restaurant (optionally narrowed
 * to a named restaurant). Computed from backend order records only.
 */
export interface UsualFacts {
  restaurantId: string;
  restaurantName: string;
  items: UsualItemFacts[];
  /** How many past orders were placed at this restaurant. */
  orderCount: number;
  lastOrderedAt: string;
}

/** A dish actually shown to the user (recommendations/menu), in shown
 * order, so follow-ups ("the second one", "cheaper ones") resolve to
 * structured ids and prices instead of guessing from text. */
export interface RecommendedDishFacts {
  dishId: string;
  dishName: string;
  restaurantName: string;
  price: number;
}

/** Structured clarification awaiting the user's next reply. The
 * plain `pendingClarification` string stays the question text (all
 * existing template/fallback paths read it); this detail carries
 * the missing field and quick-reply options across turns. */
export interface PendingClarificationFacts {
  question: string;
  missingField?: string;
  options?: string[];
}

export interface ToolTraceEntry {
  tool: string;
  ok: boolean;
  durationMs: number;
}

export interface ApprovalDecision {
  approved: boolean;
  highValueConfirmed?: boolean;
}

export const approvalDecisionSchema = z.object({
  approved: z.boolean(),
  highValueConfirmed: z.boolean().optional(),
});

/** One executed (or blocked) tool call inside a tool loop. */
export interface ToolCallRecord {
  name: string;
  args: Record<string, unknown>;
  ok: boolean;
  durationMs: number;
  /** Structured tool result (after any node-side transform). */
  result?: unknown;
  error?: string;
}

/**
 * Backend guard hooks around loop execution. The LLM proposes tool
 * calls; these hooks let deterministic backend policy (known-id
 * checks, allergen filtering, event emission, preview stop) vet,
 * transform and observe every call without the LLM knowing.
 */
export interface ToolLoopHooks {
  onToolStart?: (name: string, args: Record<string, unknown>) => void;
  /** Return an error message to block the call (fed back to the LLM
   * as the tool result so it can correct its arguments). */
  validateCall?: (
    name: string,
    args: Record<string, unknown>,
  ) => string | null;
  /** Rewrite a successful structured result before the LLM sees it
   * (e.g. allergen filtering) and before it is recorded as a fact. */
  transformResult?: (
    name: string,
    args: Record<string, unknown>,
    result: unknown,
  ) => { content: string; result: unknown };
  /** Observe a finished call; return true to stop the loop (used
   * after a successful checkout preview hands off to approval). */
  onToolResult?: (record: ToolCallRecord) => boolean;
}

export interface ToolLoopInput {
  systemPrompt: string;
  /** Full conversation visible to the model, oldest first. */
  messages: { role: "user" | "assistant"; text: string }[];
  /** Discovered MCP tools by canonical name. The implementation
   * excludes approval-gated tools (place_order) even if present. */
  tools: Map<string, DynamicStructuredTool>;
  maxSteps: number;
  signal?: AbortSignal;
}

export interface ToolLoopResult {
  /** Final assistant text, or null when the loop stopped on a tool
   * outcome (preview) or ran out of steps. */
  text: string | null;
  calls: ToolCallRecord[];
  stoppedEarly: boolean;
}

/**
 * Narrow LLM surface used by the graph. The production implementation
 * wraps ChatGoogleGenerativeAI (agent.module.ts); tests inject a
 * stub. Returning null means "fall back to the deterministic
 * heuristic extractor / template response".
 *
 * `runToolLoop` is optional: when implemented, the graph routes to
 * the generic MCP tool loop (the LLM discovers tools and decides
 * calls step by step); when absent (no API key / stubs), the
 * deterministic intent executor runs instead.
 */
export interface AgentLlm {
  readonly modelName: string | null;
  extractIntent(input: {
    history: string[];
    message: string;
    stateFactsJson: string;
  }): Promise<IntentExtraction | null>;
  generateResponse(input: { factsJson: string }): Promise<string | null>;
  getLastUsage(): { inputTokens: number; outputTokens: number } | null;
  runToolLoop?(
    input: ToolLoopInput,
    hooks?: ToolLoopHooks,
  ): Promise<ToolLoopResult | null>;
}

/** Per-invocation runtime deps passed via LangGraph configurable. */
export interface AgentRuntimeConfig {
  agentLlm: AgentLlm | null;
  mcpTools: Map<string, DynamicStructuredTool> | null;
}

export type AgentCustomEvent = {
  type: string;
  [key: string]: unknown;
};

/**
 * Reads per-invocation deps (LLM + request-scoped MCP tools) from
 * LangGraph config. These live only in `configurable` for the
 * duration of one request — they are never checkpointed into state.
 */
export function runtimeFromConfig(
  config: { configurable?: Record<string, unknown> } | undefined,
): AgentRuntimeConfig {
  const configurable = config?.configurable ?? {};
  const llmRaw = configurable["agentLlm"];
  const agentLlm =
    llmRaw !== null &&
    typeof llmRaw === "object" &&
    typeof (llmRaw as { extractIntent?: unknown }).extractIntent === "function"
      ? (llmRaw as AgentLlm)
      : null;
  const toolsRaw = configurable["mcpTools"];
  const mcpTools =
    toolsRaw instanceof Map
      ? (toolsRaw as Map<string, DynamicStructuredTool>)
      : null;
  return { agentLlm, mcpTools };
}
