"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type {
  ChatMessage,
  Conversation,
  Dish,
  Restaurant,
  ToolStep,
} from "@/lib/types";
import {
  approveAgentOrder,
  streamAgentChat,
  type AgentServerEvent,
} from "@/lib/api/agent";
import { ApiClientError, getApiErrorMessage } from "@/lib/api/errors";
import { mapDish, mapRestaurant } from "@/lib/api/catalogue";
import type { BackendDish, BackendRestaurant } from "@/lib/api/types";
import { useAuth } from "@/lib/store/auth-context";
import { uid } from "@/lib/utils";

const TOOL_LABELS: Record<string, string> = {
  search_restaurants: "Searching restaurants",
  get_menu: "Checking the menu",
  add_to_cart: "Adding to your cart",
  view_cart: "Checking your cart",
  preview_order: "Preparing your order preview",
  place_order: "Placing your order",
  track_order: "Tracking your order",
  cancel_order: "Cancelling your order",
  list_orders: "Checking your past orders",
  update_preferences: "Updating your preferences",
};

const NODE_LABELS: Record<string, string> = {
  load_context: "Loading your preferences",
  understand_request: "Understanding your request",
  validate_context: "Checking your preferences",
  tool_execution: "Working on it",
  checkout_preview: "Preparing your order preview",
  approval: "Waiting for your approval",
  order_placement: "Placing your order",
  validate_results: "Checking the results",
  response: "Wrapping up",
};

interface StoredThread {
  localId: string;
  backendThreadId: string;
  title: string;
  preview: string;
  messages: ChatMessage[];
}

export function parseStoredThread(raw: string | null): StoredThread | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as StoredThread;
    if (
      typeof parsed.backendThreadId !== "string" ||
      !Array.isArray(parsed.messages)
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function storageKey(userId: string): string {
  return `twiggy-thread-${userId}`;
}

/** Persists the latest thread snapshot (without confirmation ids) for restore on reload. */
export function serializeStoredThread(thread: StoredThread): string {
  const messages = thread.messages.slice(-50).map((message) => ({
    ...message,
    preview: message.preview
      ? { ...message.preview, confirmationId: undefined }
      : message.preview,
  }));
  return JSON.stringify({ ...thread, messages });
}

export function useChat() {
  const auth = useAuth();
  const queryClient = useQueryClient();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState("new");
  const [isResponding, setIsResponding] = useState(false);
  const busyRef = useRef(false);
  const abortRef = useRef<AbortController | null>(null);
  const activeIdRef = useRef(activeConversationId);
  activeIdRef.current = activeConversationId;
  const restoredForUserRef = useRef<string | null>(null);

  const userId = auth.user?.user.id ?? null;

  // Restore the most recent server thread for this user (if any) so
  // reopening the chat continues the same LangGraph conversation.
  useEffect(() => {
    if (!userId || restoredForUserRef.current === userId) return;
    restoredForUserRef.current = userId;
    try {
      const stored = parseStoredThread(
        window.localStorage.getItem(storageKey(userId)),
      );
      if (stored) {
        const restored: Conversation = {
          id: stored.localId,
          backendThreadId: stored.backendThreadId,
          title: stored.title,
          preview: stored.preview,
          updatedAtLabel: "Now",
          messages: stored.messages,
        };
        setConversations([restored]);
        setActiveConversationId(restored.id);
      }
    } catch {
      // storage unavailable, start fresh
    }
  }, [userId]);

  const persistThread = useCallback(
    (conversation: Conversation) => {
      if (!userId || !conversation.backendThreadId) return;
      try {
        window.localStorage.setItem(
          storageKey(userId),
          serializeStoredThread({
            localId: conversation.id,
            backendThreadId: conversation.backendThreadId,
            title: conversation.title,
            preview: conversation.preview,
            messages: conversation.messages,
          }),
        );
      } catch {
        // quota / privacy mode, persistence is best-effort
      }
    },
    [userId],
  );

  const patchConversation = useCallback(
    (
      conversationId: string,
      patch: (conversation: Conversation) => Conversation,
    ) => {
      setConversations((current) =>
        current.map((conv) =>
          conv.id === conversationId ? patch(conv) : conv,
        ),
      );
    },
    [],
  );

  const patchMessage = useCallback(
    (
      conversationId: string,
      messageId: string,
      patch: Partial<ChatMessage>,
    ) => {
      patchConversation(conversationId, (conv) => ({
        ...conv,
        messages: conv.messages.map((m) =>
          m.id === messageId ? { ...m, ...patch } : m,
        ),
      }));
    },
    [patchConversation],
  );

  /**
   * Refetch only what a turn actually changed, once, after the turn
   * ends. Previously every successful tool_result (and then
   * message_complete again) invalidated cart+orders — up to 8
   * backend calls per chat message, including for read-only
   * discovery turns that changed nothing.
   */
  const invalidateForTools = useCallback(
    (tools: ReadonlySet<string>) => {
      if (tools.has("add_to_cart") || tools.has("place_order")) {
        void queryClient.invalidateQueries({ queryKey: ["cart"] });
      }
      if (
        tools.has("place_order") ||
        tools.has("cancel_order") ||
        tools.has("track_order")
      ) {
        void queryClient.invalidateQueries({ queryKey: ["orders"] });
      }
    },
    [queryClient],
  );

  const stopStreaming = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  const sendMessage = useCallback(
    async (rawText: string) => {
      const text = rawText.trim();
      if (!text || busyRef.current) return;
      busyRef.current = true;
      setIsResponding(true);

      let conversationId = activeIdRef.current;
      if (conversationId === "new") {
        conversationId = `conv-${uid()}`;
        const title = text.length > 42 ? `${text.slice(0, 42)}…` : text;
        const fresh: Conversation = {
          id: conversationId,
          title,
          preview: text,
          updatedAtLabel: "Now",
          messages: [],
        };
        setConversations((current) => [fresh, ...current]);
        setActiveConversationId(conversationId);
      }

      const userMessage: ChatMessage = {
        id: uid(),
        role: "user",
        content: text,
        createdAt: Date.now(),
      };
      const assistantId = uid();
      const assistantPlaceholder: ChatMessage = {
        id: assistantId,
        role: "assistant",
        content: "",
        toolSteps: [],
        isStreaming: true,
        createdAt: Date.now(),
      };
      patchConversation(conversationId, (conv) => ({
        ...conv,
        messages: [...conv.messages, userMessage, assistantPlaceholder],
      }));

      const convNow = conversations.find((c) => c.id === conversationId);
      const backendThreadId = convNow?.backendThreadId;
      const abort = new AbortController();
      abortRef.current = abort;
      let completed = false;
      let sawErrorEvent = false;
      const toolsThisTurn = new Set<string>();

      const upsertStep = (
        label: string,
        status: ToolStep["status"],
        extra?: { durationMs?: number; detail?: string },
      ) => {
        patchConversation(conversationId, (conv) => ({
          ...conv,
          messages: conv.messages.map((m) => {
            if (m.id !== assistantId) return m;
            const steps = [...(m.toolSteps ?? [])];
            const existingIndex = steps.findIndex((s) => s.label === label);
            if (existingIndex >= 0) {
              steps[existingIndex] = {
                ...steps[existingIndex]!,
                status,
                ...(extra?.durationMs !== undefined
                  ? { durationMs: extra.durationMs }
                  : {}),
                ...(extra?.detail !== undefined
                  ? { detail: extra.detail }
                  : {}),
              };
            } else {
              steps.push({ id: uid(), label, status, ...extra });
            }
            return { ...m, toolSteps: steps };
          }),
        }));
      };

      try {
        const result = await streamAgentChat(
          backendThreadId
            ? { message: text, threadId: backendThreadId }
            : { message: text },
          (event: AgentServerEvent) => {
            switch (event.type) {
              case "message_start":
                patchConversation(conversationId, (conv) => ({
                  ...conv,
                  backendThreadId: event.threadId,
                }));
                break;
              case "status": {
                const label = NODE_LABELS[event.node];
                if (label) upsertStep(label, "active");
                break;
              }
              case "tool_start":
                upsertStep(TOOL_LABELS[event.tool] ?? event.tool, "active");
                break;
              case "tool_result": {
                upsertStep(
                  TOOL_LABELS[event.tool] ?? event.tool,
                  event.ok ? "done" : "error",
                  { durationMs: event.durationMs, detail: event.detail },
                );
                if (event.ok) toolsThisTurn.add(event.tool);
                break;
              }
              case "checkout_preview":
                // Totals-only heads-up; the full preview arrives with
                // approval_required right after.
                break;
              case "approval_required":
                // The newly emitted card is the live one (fresh
                // preview, or a confirmation reminder re-emitting
                // the same preview): any earlier awaiting card is
                // superseded and must not stay clickable.
                patchConversation(conversationId, (conv) => ({
                  ...conv,
                  messages: conv.messages.map((m) =>
                    m.id === assistantId
                      ? {
                          ...m,
                          preview: event.preview,
                          approvalState: "awaiting" as const,
                        }
                      : m.approvalState === "awaiting"
                        ? { ...m, approvalState: "rejected" as const }
                        : m,
                  ),
                }));
                break;
              case "clarification_required":
                // The question text itself arrives via message_delta /
                // message_complete right after; here we only attach the
                // quick-reply options, which message-bubble renders as
                // clickable suggestion chips.
                patchMessage(conversationId, assistantId, {
                  suggestions:
                    event.options && event.options.length > 0
                      ? event.options
                      : undefined,
                });
                break;
              case "message_delta":
                patchConversation(conversationId, (conv) => ({
                  ...conv,
                  messages: conv.messages.map((m) =>
                    m.id === assistantId
                      ? { ...m, content: m.content + event.text }
                      : m,
                  ),
                }));
                break;
              case "error":
                sawErrorEvent = true;
                patchMessage(conversationId, assistantId, {
                  errorMessage: event.message,
                });
                break;
              case "recommendations": {
                // Structured backend records, mapped to catalogue
                // card types here; never derived from reply text.
                patchConversation(conversationId, (conv) => ({
                  ...conv,
                  messages: conv.messages.map((m) => {
                    if (m.id !== assistantId) return m;
                    return {
                      ...m,
                      dishes:
                        event.dishes && event.dishes.length > 0
                          ? event.dishes.map((d) =>
                              mapDish(
                                {
                                  id: d.dishId,
                                  restaurantId: d.restaurantId,
                                  name: d.dishName,
                                  vegType: d.vegType as BackendDish["vegType"],
                                  jainFriendly: d.jainFriendly,
                                  spiceLevel: d.spiceLevel,
                                  allergens: d.allergens,
                                  price: d.price,
                                  prepMinutes: d.prepMinutes,
                                  rating: d.rating,
                                },
                                new Map([[d.restaurantId, d.restaurantName]]),
                              ),
                            )
                          : m.dishes,
                      restaurants:
                        event.restaurants && event.restaurants.length > 0
                          ? event.restaurants.map((r) =>
                              mapRestaurant({
                                id: r.restaurantId,
                                name: r.restaurantName,
                                city: r.city,
                                cuisine: r.cuisine,
                                description: "",
                                lat: 0,
                                lng: 0,
                                rating: r.rating,
                                openHours: "",
                                isOpen: r.isAvailable,
                                isAvailable: r.isAvailable,
                                priceBand: r.priceBand,
                              } satisfies BackendRestaurant),
                            )
                          : m.restaurants,
                    };
                  }),
                }));
                break;
              }
              case "message_complete": {
                completed = true;
                patchConversation(conversationId, (conv) => {
                  if (event.threadId)
                    conv = { ...conv, backendThreadId: event.threadId };
                  return {
                    ...conv,
                    preview: event.text.slice(0, 48),
                    messages: conv.messages.map((m) => {
                      if (m.id !== assistantId) {
                        // A completed turn is authoritative: the
                        // backend either dismissed the pending
                        // preview (rejection / new request) or
                        // superseded it with this turn's card, so
                        // no earlier card may remain awaiting.
                        return m.approvalState === "awaiting"
                          ? { ...m, approvalState: "rejected" as const }
                          : m;
                      }
                      return {
                        ...m,
                        content: event.text,
                        isStreaming: false,
                        approvalState: event.awaitingApproval
                          ? ("awaiting" as const)
                          : m.preview
                            ? ("rejected" as const)
                            : m.approvalState,
                        toolSteps: (m.toolSteps ?? []).map((s) =>
                          s.status === "active"
                            ? { ...s, status: "done" as const }
                            : s,
                        ),
                      };
                    }),
                  };
                });
                break;
              }
              default:
                break;
            }
          },
          abort.signal,
        );
        completed = completed || result.completed;
      } catch (err) {
        if (abort.signal.aborted) {
          patchMessage(conversationId, assistantId, {
            isStreaming: false,
            content: "",
            errorMessage: undefined,
          });
          patchConversation(conversationId, (conv) => ({
            ...conv,
            messages: conv.messages.filter((m) => m.id !== assistantId),
          }));
        } else {
          patchMessage(conversationId, assistantId, {
            isStreaming: false,
            errorMessage: getApiErrorMessage(err),
          });
        }
      } finally {
        abortRef.current = null;
        busyRef.current = false;
        setIsResponding(false);
      }

      // Single targeted refetch per turn (also covers streams that
      // ended early after a mutating tool already succeeded).
      invalidateForTools(toolsThisTurn);

      if (!completed && !abort.signal.aborted) {
        patchMessage(conversationId, assistantId, {
          isStreaming: false,
          errorMessage: sawErrorEvent
            ? undefined
            : "The connection was interrupted before Genie finished. You can retry this message.",
        });
      } else if (completed) {
        patchMessage(conversationId, assistantId, { isStreaming: false });
      }

      // Persist the latest snapshot for reload-restore.
      setConversations((current) => {
        const conv = current.find((c) => c.id === conversationId);
        if (conv) persistThread(conv);
        return current;
      });
    },
    [
      conversations,
      invalidateForTools,
      patchConversation,
      patchMessage,
      persistThread,
    ],
  );

  const retryMessage = useCallback(
    async (assistantMessageId: string) => {
      const conversationId = activeIdRef.current;
      const conv = conversations.find((c) => c.id === conversationId);
      if (!conv) return;
      const index = conv.messages.findIndex((m) => m.id === assistantMessageId);
      if (index <= 0) return;
      const userText = conv.messages[index - 1]?.content ?? "";
      patchConversation(conversationId, (c) => ({
        ...c,
        messages: c.messages.slice(0, index - 1),
      }));
      await sendMessage(userText);
    },
    [conversations, patchConversation, sendMessage],
  );

  const approveOrder = useCallback(
    async (
      assistantMessageId: string,
      decision: {
        approved: boolean;
        highValueConfirmed?: boolean;
        expectedTotal?: number;
      },
    ) => {
      const conversationId = activeIdRef.current;
      const conv = conversations.find((c) => c.id === conversationId);
      const backendThreadId = conv?.backendThreadId;
      if (!backendThreadId) return;
      patchMessage(conversationId, assistantMessageId, {
        isApproving: true,
      });
      try {
        const result = await approveAgentOrder({
          threadId: backendThreadId,
          approved: decision.approved,
          highValueConfirmed: decision.highValueConfirmed,
          expectedTotal: decision.expectedTotal,
        });
        patchMessage(conversationId, assistantMessageId, {
          isApproving: false,
          approvalState: result.awaitingApproval
            ? "awaiting"
            : result.orderId
              ? "placed"
              : decision.approved
                ? "failed"
                : "rejected",
          preview: result.pendingPreview ?? undefined,
          errorMessage: result.orderId
            ? undefined
            : decision.approved && !result.awaitingApproval
              ? result.text
              : undefined,
        });
        if (
          result.orderId !== null ||
          !decision.approved ||
          result.awaitingApproval
        ) {
          patchConversation(conversationId, (c) => ({
            ...c,
            messages: [
              ...c.messages,
              {
                id: uid(),
                role: "assistant",
                content: result.text,
                createdAt: Date.now(),
              } satisfies ChatMessage,
            ],
          }));
        }
        // Only a placed order changes cart/orders; a rejection or a
        // high-value reconfirmation leaves both untouched.
        if (result.orderId !== null) {
          invalidateForTools(new Set(["place_order"]));
        }
        setConversations((current) => {
          const updated = current.find((c) => c.id === conversationId);
          if (updated) persistThread(updated);
          return current;
        });
      } catch (err) {
        patchMessage(conversationId, assistantMessageId, {
          isApproving: false,
          approvalState: "failed",
          errorMessage:
            err instanceof ApiClientError
              ? err.message
              : getApiErrorMessage(err),
        });
      }
    },
    [
      conversations,
      invalidateForTools,
      patchConversation,
      patchMessage,
      persistThread,
    ],
  );

  const newChat = useCallback(() => {
    abortRef.current?.abort();
    busyRef.current = false;
    setIsResponding(false);
    setActiveConversationId("new");
  }, []);

  const selectConversation = useCallback((conversation: Conversation) => {
    abortRef.current?.abort();
    busyRef.current = false;
    setIsResponding(false);
    setConversations((current) =>
      current.some((c) => c.id === conversation.id)
        ? current.map((c) => (c.id === conversation.id ? conversation : c))
        : [conversation, ...current],
    );
    setActiveConversationId(conversation.id);
  }, []);

  const appendAssistantMessage = useCallback(
    (content: string, suggestions?: string[]) => {
      const conversationId = activeIdRef.current;
      if (conversationId === "new") return;
      const message: ChatMessage = {
        id: uid(),
        role: "assistant",
        content,
        suggestions,
        createdAt: Date.now(),
      };
      patchConversation(conversationId, (conv) => ({
        ...conv,
        messages: [...conv.messages, message],
      }));
    },
    [patchConversation],
  );

  const activeConversation = conversations.find(
    (c) => c.id === activeConversationId,
  );
  const messages: ChatMessage[] =
    activeConversationId === "new" ? [] : (activeConversation?.messages ?? []);

  return {
    conversations,
    activeConversationId,
    messages,
    isResponding,
    sendMessage,
    stopStreaming,
    retryMessage,
    approveOrder,
    newChat,
    selectConversation,
    appendAssistantMessage,
  };
}
