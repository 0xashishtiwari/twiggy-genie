import { AIMessage, HumanMessage } from "@langchain/core/messages";
import { Command } from "@langchain/langgraph";
import { ApiError } from "../../utils/api-error";
import type { AgentGraph } from "./agent.graph";
import { PROMPT_VERSION } from "./agent.prompts";
import type {
  AgentCustomEvent,
  AgentLlm,
  ApprovalDecision,
  PendingPreviewFacts,
} from "./agent.types";
import { messageText } from "./nodes/understand-request.node";
import { formatPreviewText } from "./nodes/response.node";
import {
  assertExpectedTotal,
  assertPendingApproval,
  isPendingPreviewExpired,
} from "./services/approval.service";
import {
  createConversation,
  getOwnedConversation,
  touchConversation,
} from "./services/conversation.service";
import type { McpToolFactory } from "./services/mcp-client.service";

export type AgentEvent = AgentCustomEvent;

export interface AgentServiceDeps {
  graph: AgentGraph;
  mcpToolsFactory: McpToolFactory;
  llm: AgentLlm | null;
}

/** Approval-relevant slice of thread state, already loaded by the
 * route's ready-check so chat() need not re-read the checkpoint. */
export interface KnownThreadState {
  approvalStatus?: string | null;
  pendingPreview?: PendingPreviewFacts | null;
}

export interface ChatOutcome {
  threadId: string;
  text: string;
  awaitingApproval: boolean;
  pendingPreview: PendingPreviewFacts | null;
}

export interface ApproveOutcome {
  threadId: string;
  text: string;
  awaitingApproval: boolean;
  pendingPreview: PendingPreviewFacts | null;
  orderId: string | null;
  orderStatus: string | null;
}

/**
 * Standalone chat texts recognised while an approval interrupt is
 * pending. Matching is exact after normalisation (trim, case,
 * punctuation), so "yes, also add a dosa" is a new request, not a
 * confirmation. Confirmation text never approves anything — only
 * POST /api/agent/approve resumes with `approved: true`; it merely
 * re-reminds the user to use the approval card.
 */
const CONFIRMATION_MESSAGES = new Set([
  "yes",
  "yeah",
  "yep",
  "ok",
  "okay",
  "haan",
  "han",
  "confirm",
  "approve",
  "go ahead",
  "proceed",
  "place order",
  "place the order",
  "order it",
  "checkout",
]);

const REJECTION_MESSAGES = new Set([
  "no",
  "nope",
  "nahi",
  "not now",
  "cancel",
  "cancel order",
  "don't place",
  "dont place",
  "stop",
  "dismiss",
]);

export type PendingApprovalMessageKind =
  | "confirmation"
  | "rejection"
  | "other";

export function normalizeApprovalMessage(message: string): string {
  return message
    .replace(/[‘’]/g, "'")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9'\s]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function classifyPendingApprovalMessage(
  message: string,
): PendingApprovalMessageKind {
  const normalized = normalizeApprovalMessage(message);
  if (CONFIRMATION_MESSAGES.has(normalized)) return "confirmation";
  if (REJECTION_MESSAGES.has(normalized)) return "rejection";
  return "other";
}

function lastAssistantText(
  messages: readonly { getType?: () => string }[],
): string | null {
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const message = messages[i]!;
    if (
      message instanceof AIMessage ||
      (typeof message.getType === "function" && message.getType() === "ai")
    ) {
      const text = messageText(message as AIMessage);
      if (text.trim().length > 0) return text;
    }
  }
  return null;
}

export function createAgentService(deps: AgentServiceDeps) {
  const { graph, mcpToolsFactory, llm } = deps;

  async function assertThreadAccess(
    threadId: string,
    userId: string,
  ): Promise<void> {
    await getOwnedConversation(threadId, userId);
  }

  async function assertThreadReadyForChat(
    threadId: string,
    userId: string,
  ): Promise<KnownThreadState> {
    // Ownership only. A thread awaiting approval is classified and
    // handled inside chat() (reminder, dismissal, or silent drain
    // + new turn) instead of being rejected here, so the client
    // gets a streamed, usable reply.
    await assertThreadAccess(threadId, userId);
    const snapshot = await graph.getState({
      configurable: { thread_id: threadId },
    });
    const values = snapshot.values as {
      userId?: string;
      approvalStatus?: string | null;
      pendingPreview?: PendingPreviewFacts | null;
    };
    if (values.userId && values.userId !== userId) {
      throw ApiError.notFound("Conversation not found");
    }
    // Returned so chat() can skip its own identical getState read.
    return {
      approvalStatus: values.approvalStatus ?? null,
      pendingPreview: values.pendingPreview ?? null,
    };
  }

  async function chat(input: {
    userId: string;
    token: string;
    threadId: string;
    message: string;
    signal?: AbortSignal;
    knownState?: KnownThreadState | null;
    emit: (event: AgentEvent) => void;
  }): Promise<ChatOutcome> {
    const startedAt = Date.now();

    // Tell the client we are working immediately, and start the MCP
    // handshake concurrently with the checkpoint read below instead
    // of serialising handshake → state read → graph start.
    input.emit({ type: "status", node: "understand_request" });
    const sessionPromise = mcpToolsFactory(input.token).then(
      (session) => session,
      () => null,
    );

    // While a checkout approval interrupt is pending, the graph
    // cannot accept new messages until the interrupt is resumed.
    // Classify the incoming text instead of trapping the user on
    // the pending card: standalone confirmations keep the interrupt
    // intact (chat text never approves), standalone rejections
    // resume it with approved:false and stream the dismissal reply,
    // and anything else silently drains the interrupt first, then
    // runs as a normal new request on the same thread.
    const existingValues =
      input.knownState ??
      (
        (await graph.getState({
          configurable: { thread_id: input.threadId },
        })) as { values: KnownThreadState }
      ).values;
    const pendingPreview = existingValues.pendingPreview ?? null;

    // A standalone rejection streams a resume Command instead of a
    // new message below, so the dismissal reply streams from
    // approvalNode/responseNode as usual.
    let resumeAsRejection = false;

    // Resume the pending interrupt with approved:false via invoke
    // (not stream): approvalNode clears pendingPreview /
    // pendingConfirmationId / approvalHighValueConfirmed, but no
    // rejection reply, approval_required or message_complete is
    // emitted for the drained turn. Returns the session so callers
    // can close it (expired confirmation) or reuse it (new turn).
    const drainPendingApproval = async () => {
      const drainSession = await sessionPromise;
      try {
        await graph.invoke(new Command({ resume: { approved: false } }), {
          configurable: {
            thread_id: input.threadId,
            agentLlm: llm,
            mcpTools: drainSession?.toolsByName ?? null,
          },
        });
      } catch (err) {
        console.error(
          "[agent] failed to dismiss pending approval preview",
          err,
        );
      }
      return drainSession;
    };

    if (
      existingValues.approvalStatus === "awaiting" &&
      pendingPreview != null
    ) {
      const kind = classifyPendingApprovalMessage(input.message);
      if (
        kind === "confirmation" &&
        !isPendingPreviewExpired(pendingPreview)
      ) {
        void sessionPromise.then((session) =>
          session?.close().catch(() => undefined),
        );
        const text =
          "Your order preview is waiting for your approval — use the approval card above to approve or reject it. I can't change the order until you decide.";
        input.emit({
          type: "approval_required",
          preview: pendingPreview,
        });
        input.emit({
          type: "message_complete",
          threadId: input.threadId,
          text,
          awaitingApproval: true,
        });
        return {
          threadId: input.threadId,
          text,
          awaitingApproval: true,
          pendingPreview,
        };
      }
      if (kind === "confirmation") {
        // Expired previews can never be approved (approve() drains
        // them and fails with 410); clear the interrupt instead of
        // re-emitting a dead approval card.
        const drainSession = await drainPendingApproval();
        await drainSession?.close().catch(() => undefined);
        const text =
          "This checkout preview has expired. Ask Genie to preview your order again. Your cart is unchanged — nothing was placed.";
        input.emit({
          type: "message_complete",
          threadId: input.threadId,
          text,
          awaitingApproval: false,
        });
        return {
          threadId: input.threadId,
          text,
          awaitingApproval: false,
          pendingPreview: null,
        };
      }
      if (kind === "rejection") {
        resumeAsRejection = true;
      } else {
        // New request (search, restaurant change, cart edit, …):
        // silently dismiss the paused preview — expired or not —
        // then fall through to the normal stream below on the
        // same thread. The rejection reply appended by the drained
        // turn stays in history but is never streamed.
        await drainPendingApproval();
      }
    }

    const session = await sessionPromise;
    if (session === null) {
      const text =
        "I couldn't connect to the ordering service right now. Please try again in a moment.";
      input.emit({ type: "error", message: text });
      input.emit({
        type: "message_complete",
        threadId: input.threadId,
        text,
        awaitingApproval: false,
      });
      return {
        threadId: input.threadId,
        text,
        awaitingApproval: false,
        pendingPreview: null,
      };
    }

    try {
      const stream = resumeAsRejection
        ? await graph.stream(new Command({ resume: { approved: false } }), {
            configurable: {
              thread_id: input.threadId,
              agentLlm: llm,
              mcpTools: session.toolsByName,
            },
            streamMode: ["updates", "custom"],
            signal: input.signal,
          })
        : await graph.stream(
            {
              messages: [new HumanMessage(input.message)],
              userId: input.userId,
              threadId: input.threadId,
            },
            {
              configurable: {
                thread_id: input.threadId,
                agentLlm: llm,
                mcpTools: session.toolsByName,
              },
              streamMode: ["updates", "custom"],
              signal: input.signal,
            },
          );
      for await (const chunk of stream) {
        if (Array.isArray(chunk)) {
          // [streamMode, payload] tuple form
          const [mode, payload] = chunk as [string, unknown];
          if (mode === "custom") {
            if (
              payload !== null &&
              typeof payload === "object" &&
              typeof (payload as { type?: unknown }).type === "string"
            ) {
              input.emit(payload as AgentCustomEvent);
            }
          } else if (
            mode === "updates" &&
            payload !== null &&
            typeof payload === "object"
          ) {
            for (const nodeName of Object.keys(
              payload as Record<string, unknown>,
            )) {
              input.emit({ type: "status", node: nodeName });
            }
          }
        } else if (chunk !== null && typeof chunk === "object") {
          const record = chunk as Record<string, unknown>;
          if (typeof record["type"] === "string") {
            input.emit(record as AgentCustomEvent);
          } else {
            for (const nodeName of Object.keys(record)) {
              input.emit({ type: "status", node: nodeName });
            }
          }
        }
      }
    } catch (err) {
      if (!input.signal?.aborted) {
        console.error("[agent] chat stream failed", err);
        input.emit({
          type: "error",
          message: "Something went wrong while handling your request.",
        });
      }
    } finally {
      await session.close().catch(() => undefined);
    }

    const snapshot = await graph.getState({
      configurable: { thread_id: input.threadId },
    });
    const values = snapshot.values;
    const awaitingApproval =
      values.approvalStatus === "awaiting" && values.pendingPreview !== null;
    const text = awaitingApproval
      ? formatPreviewText(values.pendingPreview!)
      : (lastAssistantText(values.messages) ??
        "I can help you find a dish, manage your cart, or track an order.");

    if (awaitingApproval) {
      input.emit({
        type: "approval_required",
        preview: values.pendingPreview,
      });
    }
    input.emit({
      type: "message_complete",
      threadId: input.threadId,
      text,
      awaitingApproval,
    });
    emitObservability(
      input.threadId,
      values.turnOutcome,
      values.toolTrace,
      Date.now() - startedAt,
    );
    void touchConversation(input.threadId);
    return {
      threadId: input.threadId,
      text,
      awaitingApproval,
      pendingPreview: awaitingApproval ? values.pendingPreview : null,
    };
  }

  async function approve(input: {
    userId: string;
    token: string;
    threadId: string;
    approved: boolean;
    highValueConfirmed?: boolean;
    expectedTotal?: number;
  }): Promise<ApproveOutcome> {
    await assertThreadAccess(input.threadId, input.userId);
    const startedAt = Date.now();
    const snapshot = await graph.getState({
      configurable: { thread_id: input.threadId },
    });
    const values = snapshot.values;
    const pending = assertPendingApproval(
      values.approvalStatus ?? "none",
      values.pendingPreview ?? null,
      values.pendingConfirmationId ?? null,
    );

    const resume = async (decision: ApprovalDecision) => {
      const session = await mcpToolsFactory(input.token);
      try {
        return await graph.invoke(new Command({ resume: decision }), {
          configurable: {
            thread_id: input.threadId,
            agentLlm: llm,
            mcpTools: session.toolsByName,
          },
        });
      } finally {
        await session.close().catch(() => undefined);
      }
    };

    if (isPendingPreviewExpired(pending)) {
      await resume({ approved: false }).catch(() => undefined);
      throw new ApiError(
        410,
        "This checkout preview has expired. Ask Genie to preview your order again.",
      );
    }
    assertExpectedTotal(pending, input.expectedTotal);

    const result = await resume({
      approved: input.approved,
      highValueConfirmed: input.highValueConfirmed === true,
    });
    const resultValues = result as typeof values;
    const awaitingApproval =
      resultValues.approvalStatus === "awaiting" &&
      resultValues.pendingPreview !== null;
    const text = awaitingApproval
      ? `This order totals ₹${resultValues.pendingPreview!.total}, which is above ₹2,000. Please explicitly confirm this exact total to place it.`
      : (lastAssistantText(resultValues.messages ?? []) ?? "Done.");
    emitObservability(
      input.threadId,
      resultValues.turnOutcome,
      resultValues.toolTrace,
      Date.now() - startedAt,
    );
    void touchConversation(input.threadId);
    return {
      threadId: input.threadId,
      text,
      awaitingApproval,
      pendingPreview: awaitingApproval ? resultValues.pendingPreview : null,
      orderId: resultValues.placedOrderId ?? null,
      orderStatus: resultValues.placedOrderStatus ?? null,
    };
  }

  function emitObservability(
    threadId: string,
    outcome: string | null,
    toolTrace: { tool: string; ok: boolean; durationMs: number }[] | undefined,
    latencyMs: number,
  ): void {
    const usage = llm?.getLastUsage() ?? null;
    console.log(
      `[agent] thread=${threadId} promptVersion=${PROMPT_VERSION} ` +
        `model=${llm?.modelName ?? "none"} outcome=${outcome ?? "unknown"} ` +
        `tools=${(toolTrace ?? []).map((t) => `${t.tool}:${t.ok ? "ok" : "err"}:${t.durationMs}ms`).join(",") || "none"} ` +
        `latencyMs=${latencyMs}` +
        (usage
          ? ` tokens=in:${usage.inputTokens}/out:${usage.outputTokens}`
          : ""),
    );
  }

  return {
    assertThreadAccess,
    assertThreadReadyForChat,
    createThread: (userId: string, firstMessage: string) =>
      createConversation(userId, firstMessage),
    chat,
    approve,
  };
}

export type AgentService = ReturnType<typeof createAgentService>;
