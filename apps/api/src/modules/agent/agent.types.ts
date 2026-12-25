import type { DynamicStructuredTool } from "@langchain/core/tools";
import { z } from "zod";

/**
 * Structured intent extracted from a user message. The LLM proposes
 * this; backend validation (profile merge, quantity clamps) decides
 * what is actually executed. The LLM never supplies prices,
 * availability, or approval — those come from backend services.
 */
export const intentActionSchema = z.enum([
  "search_restaurants",
  "find_dish",
  "add_to_cart",
  "view_cart",
  "checkout",
  "track_order",
  "cancel_order",
  "chat",
]);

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

/**
 * Narrow LLM surface used by the graph. The production implementation
 * wraps ChatGoogleGenerativeAI (agent.module.ts); tests inject a
 * stub. Returning null means "fall back to the deterministic
 * heuristic extractor / template response".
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
