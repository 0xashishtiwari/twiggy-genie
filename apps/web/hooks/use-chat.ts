"use client";

import { useCallback, useRef, useState } from "react";
import type {
  ChatMessage,
  Conversation,
  Dish,
  Restaurant,
  ToolStep,
} from "@/lib/types";
import { runChatEngine } from "@/lib/services/chat-engine";
import { useApp } from "@/lib/store/app-context";
import { delay, prefersReducedMotion, uid } from "@/lib/utils";

interface UseChatOptions {
  restaurants: Restaurant[];
  dishes: Dish[];
  onRequestPreview: () => void;
}

export function useChat({ restaurants, dishes, onRequestPreview }: UseChatOptions) {
  const app = useApp();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string>("new");
  const [isResponding, setIsResponding] = useState(false);
  const lastDishIdsRef = useRef<string[]>([]);
  const lastAddedDishIdRef = useRef<string | null>(null);
  const busyRef = useRef(false);

  // Keep a fresh snapshot for the engine without stale closures.
  const snapshotRef = useRef({ cartItems: app.cartItems, selectedRestaurantId: app.selectedRestaurantId, vegOnly: app.user.vegOnly });
  snapshotRef.current = {
    cartItems: app.cartItems,
    selectedRestaurantId: app.selectedRestaurantId,
    vegOnly: app.user.vegOnly,
  };

  const commitMessage = useCallback(
    (conversationId: string, message: ChatMessage) => {
      setConversations((current) =>
        current.map((conv) =>
          conv.id === conversationId
            ? { ...conv, messages: [...conv.messages, message] }
            : conv,
        ),
      );
    },
    [],
  );

  const patchMessage = useCallback(
    (conversationId: string, messageId: string, patch: Partial<ChatMessage>) => {
      setConversations((current) =>
        current.map((conv) =>
          conv.id === conversationId
            ? {
                ...conv,
                messages: conv.messages.map((m) =>
                  m.id === messageId ? { ...m, ...patch } : m,
                ),
              }
            : conv,
        ),
      );
    },
    [],
  );

  const appendAssistantMessage = useCallback(
    (content: string, suggestions?: string[]) => {
      const message: ChatMessage = {
        id: uid(),
        role: "assistant",
        content,
        suggestions,
        createdAt: Date.now(),
      };
      setConversations((current) =>
        current.map((conv) =>
          conv.id === activeConversationId
            ? { ...conv, messages: [...conv.messages, message] }
            : conv,
        ),
      );
    },
    [activeConversationId],
  );

  const newChat = useCallback(() => {
    setActiveConversationId("new");
    lastDishIdsRef.current = [];
    busyRef.current = false;
    setIsResponding(false);
  }, []);

  const selectConversation = useCallback(
    (conversation: Conversation) => {
      setConversations((current) =>
        current.some((c) => c.id === conversation.id) ? current : [conversation, ...current],
      );
      setActiveConversationId(conversation.id);
      const lastAssistant = [...conversation.messages].reverse().find((m) => m.role === "assistant");
      if (lastAssistant?.dishes) {
        lastDishIdsRef.current = lastAssistant.dishes.map((d) => d.id);
      }
    },
    [],
  );

  const registerConversations = useCallback((list: Conversation[]) => {
    setConversations((current) => (current.length === 0 ? list : current));
  }, []);

  const sendMessage = useCallback(
    async (rawText: string) => {
      const text = rawText.trim();
      if (!text || busyRef.current) return;
      busyRef.current = true;
      setIsResponding(true);

      const reduced = prefersReducedMotion();
      let conversationId = activeConversationId;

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
        // Let state settle before appending.
        await delay(reduced ? 10 : 40);
      }

      const userMessage: ChatMessage = {
        id: uid(),
        role: "user",
        content: text,
        createdAt: Date.now(),
      };
      commitMessage(conversationId, userMessage);

      const snap = snapshotRef.current;
      const result = runChatEngine(text, {
        dishes,
        restaurants,
        cartItems: snap.cartItems,
        selectedRestaurantId: snap.selectedRestaurantId,
        lastDishIds: lastDishIdsRef.current,
        lastAddedDishId: lastAddedDishIdRef.current,
        vegOnly: snap.vegOnly,
      });

      // Apply cart side effects after the tool steps play out.
      const initialSteps: ToolStep[] = result.toolSteps.map((label, i) => ({
        id: uid() + i,
        label,
        status: i === 0 ? "active" : "pending",
      }));

      const assistantId = uid();
      const assistantPlaceholder: ChatMessage = {
        id: assistantId,
        role: "assistant",
        content: "",
        toolSteps: initialSteps,
        isStreaming: true,
        createdAt: Date.now(),
      };
      commitMessage(conversationId, assistantPlaceholder);

      // Play tool steps sequentially.
      for (let i = 0; i < initialSteps.length; i++) {
        await delay(reduced ? 40 : 420);
        setConversations((current) =>
          current.map((conv) =>
            conv.id === conversationId
              ? {
                  ...conv,
                  messages: conv.messages.map((m) =>
                    m.id === assistantId
                      ? {
                          ...m,
                          toolSteps: m.toolSteps?.map((s, idx) =>
                            idx < i
                              ? { ...s, status: "done" as const }
                              : idx === i
                                ? { ...s, status: "done" as const }
                                : s,
                          ),
                        }
                      : m,
                  ),
                }
              : conv,
          ),
        );
      }

      if (result.cartActions.length > 0) {
        app.applyCartActions(result.cartActions);
        for (const action of result.cartActions) {
          if (action.type === "add") lastAddedDishIdRef.current = action.dishId;
          if (action.type === "remove" && lastAddedDishIdRef.current === action.dishId) {
            lastAddedDishIdRef.current = null;
          }
        }
      }

      const resultDishes = result.dishIds
        .map((id) => dishes.find((d) => d.id === id))
        .filter((d): d is Dish => Boolean(d));
      const resultRestaurants = result.restaurantIds
        .map((id) => restaurants.find((r) => r.id === id))
        .filter((r): r is Restaurant => Boolean(r));

      if (result.dishIds.length > 0) {
        lastDishIdsRef.current = result.dishIds;
      }

      // Stream the reply text word by word.
      const words = result.reply.split(" ");
      if (reduced) {
        patchMessage(conversationId, assistantId, {
          content: result.reply,
          dishes: resultDishes.length ? resultDishes : undefined,
          restaurants: resultRestaurants.length ? resultRestaurants : undefined,
          suggestions: result.suggestions,
          isStreaming: false,
          toolSteps: initialSteps.map((s) => ({ ...s, status: "done" as const })),
        });
      } else {
        let streamed = "";
        for (let i = 0; i < words.length; i++) {
          streamed += (i === 0 ? "" : " ") + words[i];
          const isLast = i === words.length - 1;
          patchMessage(conversationId, assistantId, { content: streamed });
          if (!isLast) await delay(28);
        }
        patchMessage(conversationId, assistantId, {
          dishes: resultDishes.length ? resultDishes : undefined,
          restaurants: resultRestaurants.length ? resultRestaurants : undefined,
          suggestions: result.suggestions,
          isStreaming: false,
          toolSteps: initialSteps.map((s) => ({ ...s, status: "done" as const })),
        });
      }

      // Update conversation preview and title freshness.
      setConversations((current) =>
        current.map((conv) =>
          conv.id === conversationId
            ? { ...conv, preview: result.reply.slice(0, 48), updatedAtLabel: "Now" }
            : conv,
        ),
      );

      busyRef.current = false;
      setIsResponding(false);

      if (result.openPreview) {
        onRequestPreview();
      }
    },
    [
      activeConversationId,
      app,
      commitMessage,
      dishes,
      onRequestPreview,
      patchMessage,
      restaurants,
    ],
  );

  const activeConversation = conversations.find((c) => c.id === activeConversationId);
  const messages: ChatMessage[] =
    activeConversationId === "new" ? [] : (activeConversation?.messages ?? []);

  return {
    conversations,
    activeConversationId,
    messages,
    isResponding,
    sendMessage,
    newChat,
    selectConversation,
    registerConversations,
    appendAssistantMessage,
  };
}
