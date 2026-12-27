import type { BaseMessage } from "@langchain/core/messages";
import { Annotation, messagesStateReducer } from "@langchain/langgraph";
import type {
  CartSnapshotFacts,
  IntentExtraction,
  PendingClarificationFacts,
  PendingPreviewFacts,
  RecommendedDishFacts,
  ToolTraceEntry,
  UsualFacts,
} from "./agent.types";

function replace<T>(_current: T, next: T): T {
  return next;
}

export type ApprovalStatus =
  "none" | "awaiting" | "approved" | "rejected" | "placed";

/**
 * Checkpointed conversation state. Deliberately contains no tokens,
 * no API keys and no tool credentials — the authenticated user's
 * bearer token is re-supplied per request through LangGraph config
 * (never persisted), and approval is never inferred from history:
 * `pendingConfirmationId`/`pendingPreview` are written only from a
 * real preview_order tool response (deterministic checkout-preview
 * node, or the LLM tool loop intercepting that same tool).
 */
export const AgentState = Annotation.Root({
  messages: Annotation<BaseMessage[]>({
    reducer: messagesStateReducer,
    default: () => [],
  }),
  userId: Annotation<string>({
    reducer: replace,
    default: () => "",
  }),
  threadId: Annotation<string>({
    reducer: replace,
    default: () => "",
  }),
  intent: Annotation<IntentExtraction | null>({
    reducer: replace,
    default: () => null,
  }),
  effectiveCity: Annotation<string | null>({
    reducer: replace,
    default: () => null,
  }),
  effectiveAllergens: Annotation<string[]>({
    reducer: replace,
    default: () => [],
  }),
  profileDiet: Annotation<string | null>({
    reducer: replace,
    default: () => null,
  }),
  pendingClarification: Annotation<string | null>({
    reducer: replace,
    default: () => null,
  }),
  pendingClarificationDetail: Annotation<PendingClarificationFacts | null>({
    reducer: replace,
    default: () => null,
  }),
  selectedRestaurantId: Annotation<string | null>({
    reducer: replace,
    default: () => null,
  }),
  selectedDishIds: Annotation<string[]>({
    reducer: replace,
    default: () => [],
  }),
  cartSnapshot: Annotation<CartSnapshotFacts | null>({
    reducer: replace,
    default: () => null,
  }),
  pendingConfirmationId: Annotation<string | null>({
    reducer: replace,
    default: () => null,
  }),
  pendingPreview: Annotation<PendingPreviewFacts | null>({
    reducer: replace,
    default: () => null,
  }),
  approvalStatus: Annotation<ApprovalStatus>({
    reducer: replace,
    default: () => "none" as ApprovalStatus,
  }),
  approvalHighValueConfirmed: Annotation<boolean>({
    reducer: replace,
    default: () => false,
  }),
  placedOrderId: Annotation<string | null>({
    reducer: replace,
    default: () => null,
  }),
  placedOrderStatus: Annotation<string | null>({
    reducer: replace,
    default: () => null,
  }),
  lastOrderId: Annotation<string | null>({
    reducer: replace,
    default: () => null,
  }),
  currentTask: Annotation<string | null>({
    reducer: replace,
    default: () => null,
  }),
  /** Final reply text from the LLM tool loop (validated against
   * tool facts by the response node before use). */
  agentFinalText: Annotation<string | null>({
    reducer: replace,
    default: () => null,
  }),
  turnOutcome: Annotation<string | null>({
    reducer: replace,
    default: () => null,
  }),
  turnFacts: Annotation<Record<string, unknown>>({
    reducer: replace,
    default: () => ({}),
  }),
  toolTrace: Annotation<ToolTraceEntry[]>({
    reducer: replace,
    default: () => [],
  }),
  errorMessage: Annotation<string | null>({
    reducer: replace,
    default: () => null,
  }),
  /** Dish ids from the most recent recommendation/menu event, in shown order. */
  lastRecommendedDishIds: Annotation<string[]>({
    reducer: replace,
    default: () => [],
  }),
  profileLatitude: Annotation<number | null>({
    reducer: replace,
    default: () => null,
  }),
  profileLongitude: Annotation<number | null>({
    reducer: replace,
    default: () => null,
  }),
  /** Preference memory for this turn (loaded by the context loader;
   * null when there are no past orders). */
  usualFacts: Annotation<UsualFacts | null>({
    reducer: replace,
    default: () => null,
  }),
  /** Permanent-profile fields loaded by the context-loader node,
   * kept separate from per-request effective constraints. */
  profileAllergens: Annotation<string[]>({
    reducer: replace,
    default: () => [],
  }),
  profileCity: Annotation<string | null>({
    reducer: replace,
    default: () => null,
  }),
  /** Set when trusted context (profile) could not be loaded; the
   * policy node turns this into an error outcome. */
  contextError: Annotation<string | null>({
    reducer: replace,
    default: () => null,
  }),
  /** Dishes actually shown last discovery/menu turn, in shown order. */
  lastRecommendedDishes: Annotation<RecommendedDishFacts[]>({
    reducer: replace,
    default: () => [],
  }),
  /** Last discovery query/constraints, so follow-up refinements
   * ("cheaper ones", "show more") refine instead of restarting. */
  lastDishQuery: Annotation<string | null>({
    reducer: replace,
    default: () => null,
  }),
  lastMaxPricePerItem: Annotation<number | null>({
    reducer: replace,
    default: () => null,
  }),
});

export type AgentStateType = typeof AgentState.State;
