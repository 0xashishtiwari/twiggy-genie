import { apiClient, API_BASE_URL } from "./client";
import { ApiClientError, toApiClientError } from "./errors";
import { SseParser, type SseEvent } from "./sse-parser";
import type {
  AgentPreview as PreviewFacts,
  ApiEnvelope,
  ApproveResult,
} from "./types";

export type { AgentPreview, ApproveResult } from "./types";

/** Structured catalogue records emitted with the `recommendations` SSE event. */
export interface RecommendationDishPayload {
  dishId: string;
  restaurantId: string;
  dishName: string;
  restaurantName: string;
  price: number;
  vegType: string;
  jainFriendly: boolean;
  spiceLevel: number;
  allergens: string[];
  prepMinutes: number;
  rating: number;
  available: boolean;
}

export interface RecommendationRestaurantPayload {
  restaurantId: string;
  restaurantName: string;
  city: string;
  cuisine: string;
  rating: number;
  isAvailable: boolean;
  priceBand: number;
}

function toRecommendationDish(
  value: unknown,
): RecommendationDishPayload | null {
  if (!isRecord(value)) return null;
  const dishId = value["dishId"];
  const dishName = value["dishName"];
  const price = value["price"];
  if (
    typeof dishId !== "string" ||
    typeof dishName !== "string" ||
    typeof price !== "number"
  ) {
    return null;
  }
  return {
    dishId,
    dishName,
    price,
    restaurantId:
      typeof value["restaurantId"] === "string" ? value["restaurantId"] : "",
    restaurantName:
      typeof value["restaurantName"] === "string"
        ? value["restaurantName"]
        : "",
    vegType: typeof value["vegType"] === "string" ? value["vegType"] : "veg",
    jainFriendly: value["jainFriendly"] === true,
    spiceLevel:
      typeof value["spiceLevel"] === "number" ? value["spiceLevel"] : 0,
    allergens: Array.isArray(value["allergens"])
      ? (value["allergens"] as unknown[]).filter(
          (a): a is string => typeof a === "string",
        )
      : [],
    prepMinutes:
      typeof value["prepMinutes"] === "number" ? value["prepMinutes"] : 0,
    rating: typeof value["rating"] === "number" ? value["rating"] : 0,
    available: value["available"] !== false,
  };
}

function toRecommendationRestaurant(
  value: unknown,
): RecommendationRestaurantPayload | null {
  if (!isRecord(value)) return null;
  const restaurantId = value["restaurantId"];
  const restaurantName = value["restaurantName"];
  if (typeof restaurantId !== "string" || typeof restaurantName !== "string") {
    return null;
  }
  return {
    restaurantId,
    restaurantName,
    city: typeof value["city"] === "string" ? value["city"] : "",
    cuisine: typeof value["cuisine"] === "string" ? value["cuisine"] : "",
    rating: typeof value["rating"] === "number" ? value["rating"] : 0,
    isAvailable: value["isAvailable"] !== false,
    priceBand: typeof value["priceBand"] === "number" ? value["priceBand"] : 2,
  };
}

/**
 * Events emitted by POST /api/agent/chat. The backend currently
 * emits message_start, status, tool_start, tool_result,
 * checkout_preview, approval_required, clarification_required,
 * error and message_complete; message_delta streams the reply text.
 * Unknown event types pass through untouched.
 */
export type AgentServerEvent =
  | { type: "message_start"; threadId: string }
  | { type: "status"; node: string }
  | { type: "tool_start"; tool: string }
  | {
      type: "tool_result";
      tool: string;
      ok: boolean;
      durationMs?: number;
      detail?: string;
    }
  | {
      type: "checkout_preview";
      total: number;
      subtotal: number;
      deliveryFee: number;
      requiresAdditionalConfirmation: boolean;
      expiresAt: string;
    }
  | { type: "approval_required"; preview: PreviewFacts }
  | {
      type: "recommendations";
      dishes?: RecommendationDishPayload[];
      restaurants?: RecommendationRestaurantPayload[];
    }
  | {
      type: "clarification_required";
      question?: string;
      missingField?: string;
      options?: string[];
    }
  | { type: "message_delta"; text: string }
  | {
      type: "message_complete";
      threadId: string;
      text: string;
      awaitingApproval: boolean;
    }
  | { type: "error"; message: string }
  | {
      type: "unknown_event";
      rawType: string;
      data: Record<string, unknown>;
    };

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

/** Narrows a raw SSE payload into a typed agent event. */
export function toAgentEvent(event: SseEvent): AgentServerEvent {
  const data = isRecord(event.data) ? event.data : {};
  switch (event.type) {
    case "message_start":
      return {
        type: "message_start",
        threadId: typeof data["threadId"] === "string" ? data["threadId"] : "",
      };
    case "status":
      return {
        type: "status",
        node: typeof data["node"] === "string" ? data["node"] : "",
      };
    case "tool_start":
      return {
        type: "tool_start",
        tool: typeof data["tool"] === "string" ? data["tool"] : "",
      };
    case "tool_result":
      return {
        type: "tool_result",
        tool: typeof data["tool"] === "string" ? data["tool"] : "",
        ok: data["ok"] === true,
        ...(typeof data["durationMs"] === "number"
          ? { durationMs: data["durationMs"] }
          : {}),
        ...(typeof data["detail"] === "string" && data["detail"].length > 0
          ? { detail: data["detail"] }
          : {}),
      };
    case "checkout_preview":
      return {
        type: "checkout_preview",
        total: typeof data["total"] === "number" ? data["total"] : 0,
        subtotal: typeof data["subtotal"] === "number" ? data["subtotal"] : 0,
        deliveryFee:
          typeof data["deliveryFee"] === "number" ? data["deliveryFee"] : 0,
        requiresAdditionalConfirmation:
          data["requiresAdditionalConfirmation"] === true,
        expiresAt:
          typeof data["expiresAt"] === "string" ? data["expiresAt"] : "",
      };
    case "approval_required":
      return {
        type: "approval_required",
        preview: data["preview"] as PreviewFacts,
      };
    case "recommendations": {
      const dishes = Array.isArray(data["dishes"])
        ? (data["dishes"] as unknown[])
            .map(toRecommendationDish)
            .filter((d): d is RecommendationDishPayload => d !== null)
        : undefined;
      const restaurants = Array.isArray(data["restaurants"])
        ? (data["restaurants"] as unknown[])
            .map(toRecommendationRestaurant)
            .filter((r): r is RecommendationRestaurantPayload => r !== null)
        : undefined;
      return {
        type: "recommendations",
        ...(dishes && dishes.length > 0 ? { dishes } : {}),
        ...(restaurants && restaurants.length > 0 ? { restaurants } : {}),
      };
    }
    case "clarification_required": {
      const options = Array.isArray(data["options"])
        ? (data["options"] as unknown[]).filter(
            (o): o is string => typeof o === "string" && o.trim().length > 0,
          )
        : undefined;
      return {
        type: "clarification_required",
        ...(typeof data["question"] === "string"
          ? { question: data["question"] }
          : {}),
        ...(typeof data["missingField"] === "string"
          ? { missingField: data["missingField"] }
          : {}),
        ...(options !== undefined && options.length > 0 ? { options } : {}),
      };
    }
    case "message_delta":
      return {
        type: "message_delta",
        text: typeof data["text"] === "string" ? data["text"] : "",
      };
    case "message_complete":
      return {
        type: "message_complete",
        threadId: typeof data["threadId"] === "string" ? data["threadId"] : "",
        text: typeof data["text"] === "string" ? data["text"] : "",
        awaitingApproval: data["awaitingApproval"] === true,
      };
    case "error":
      return {
        type: "error",
        message:
          typeof data["message"] === "string"
            ? data["message"]
            : "Something went wrong. Please try again.",
      };
    default:
      return { type: "unknown_event", rawType: event.type, data };
  }
}

export interface StreamAgentChatResult {
  /** True when a message_complete event was received. */
  completed: boolean;
}

/**
 * Streams one chat turn over SSE. Uses fetch (not EventSource) so
 * the HttpOnly cookie is sent via credentials and the AbortSignal
 * controls cancellation. Pre-stream HTTP errors (401/404/409 from
 * route pre-checks) are thrown as ApiClientError; mid-stream
 * failures resolve with completed=false so the caller can offer a
 * retry. AbortError propagates when the signal aborts.
 */
export async function streamAgentChat(
  input: { message: string; threadId?: string },
  onEvent: (event: AgentServerEvent) => void,
  signal?: AbortSignal,
): Promise<StreamAgentChatResult> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/agent/chat`, {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        Accept: "text/event-stream",
      },
      body: JSON.stringify(
        input.threadId
          ? { message: input.message, threadId: input.threadId }
          : { message: input.message },
      ),
      signal,
    });
  } catch (err) {
    if (signal?.aborted) throw err;
    throw new ApiClientError(
      0,
      "Could not reach the server. Check that the API is running, then try again.",
    );
  }

  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    let fieldErrors: { field: string; message: string }[] = [];
    try {
      const body = (await response.json()) as {
        message?: unknown;
        errors?: unknown;
      };
      if (typeof body.message === "string" && body.message) {
        message = body.message;
      }
      if (Array.isArray(body.errors)) {
        fieldErrors = body.errors
          .filter(
            (e): e is { field: string; message: string } =>
              e !== null &&
              typeof e === "object" &&
              typeof (e as { message?: unknown }).message === "string",
          )
          .map((e) => ({
            field: typeof e.field === "string" ? e.field : "body",
            message: e.message,
          }));
      }
    } catch {
      // keep generic message
    }
    throw new ApiClientError(response.status, message, { fieldErrors });
  }

  if (response.body === null) {
    return { completed: false };
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  const parser = new SseParser();
  let completed = false;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      const text = decoder.decode(value, { stream: true });
      for (const rawEvent of parser.push(text)) {
        const event = toAgentEvent(rawEvent);
        if (event.type === "message_complete") completed = true;
        onEvent(event);
      }
    }
    const tail = decoder.decode();
    const trailing = [...(tail ? parser.push(tail) : []), ...parser.flush()];
    for (const rawEvent of trailing) {
      const event = toAgentEvent(rawEvent);
      if (event.type === "message_complete") completed = true;
      onEvent(event);
    }
  } catch (err) {
    if (signal?.aborted) throw err;
    return { completed };
  }
  return { completed };
}

/**
 * Resumes a paused checkout with an explicit approval decision.
 * This is the only path that can place an order; chat messages
 * never approve.
 */
export async function approveAgentOrder(input: {
  threadId: string;
  approved: boolean;
  highValueConfirmed?: boolean;
  expectedTotal?: number;
}): Promise<ApproveResult> {
  try {
    const { data } = await apiClient.post<ApiEnvelope<ApproveResult>>(
      "/agent/approve",
      input,
    );
    return data.data;
  } catch (err) {
    throw toApiClientError(err);
  }
}
