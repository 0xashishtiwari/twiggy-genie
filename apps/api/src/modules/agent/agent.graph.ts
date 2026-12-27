import type { RunnableConfig } from "@langchain/core/runnables";
import { END, START, StateGraph } from "@langchain/langgraph";
import type { AgentStateType } from "./agent.state";
import { AgentState } from "./agent.state";
import type { AgentCheckpointer } from "./agent.checkpointer";
import { runtimeFromConfig } from "./agent.types";
import { agentLoopNode } from "./nodes/agent-loop.node";
import { approvalNode } from "./nodes/approval.node";
import { checkoutPreviewNode } from "./nodes/checkout-preview.node";
import { clarificationNode } from "./nodes/clarification.node";
import { loadContextNode } from "./nodes/context-loader.node";
import { orderPlacementNode } from "./nodes/order-placement.node";
import { responseNode } from "./nodes/response.node";
import { toolExecutionNode } from "./nodes/tool-execution.node";
import { understandRequestNode } from "./nodes/understand-request.node";
import { validateContextNode } from "./nodes/validate-context.node";
import { validateResultsNode } from "./nodes/validate-results.node";

function routeAfterValidate(state: AgentStateType): string {
  if (state.turnOutcome === "error") {
    return "response";
  }
  if (state.pendingClarification !== null) {
    return "clarification";
  }
  const action = state.intent?.action;
  if (action === "ORDER_PREVIEW" || action === "ORDER_APPROVAL") {
    return "checkout_preview";
  }
  if (action === "GENERAL_CONVERSATION" || action === "ASSISTANT_IDENTITY") {
    return "response";
  }
  return "tool_execution";
}

function routeAfterPreview(state: AgentStateType): string {
  return state.turnOutcome === "error" ? "response" : "approval";
}

/** LLMs that can drive the generic MCP tool loop take it directly
 * after context loading; everyone else (no key, stubs) keeps the
 * intent-extraction path below. */
function routeAfterLoadContext(
  _state: AgentStateType,
  config?: RunnableConfig,
): string {
  const { agentLlm } = runtimeFromConfig(config);
  return typeof agentLlm?.runToolLoop === "function"
    ? "agent_loop"
    : "understand_request";
}

function routeAfterAgentLoop(state: AgentStateType): string {
  if (state.turnOutcome === "error") return "response";
  if (state.pendingPreview !== null) return "approval";
  return "validate_results";
}

function routeAfterApproval(state: AgentStateType): string {
  return state.approvalStatus === "approved" ? "order_placement" : "response";
}

/**
 * Genie graph. load_context (deterministic profile/usual) is shared,
 * then either:
 * - agent_loop: LLM drives the discovered MCP tools step by step
 *   (backend guard hooks vet every call; preview hands off to
 *   approval), or
 * - understanding-first fallback (no LLM tool loop available):
 *   understand (structured LLM planning call / heuristic) ->
 *   validate_context (deterministic policy) -> clarification |
 *   checkout preview | tool execution.
 * Both converge on validate_results -> response. Checkout always
 * interrupts at approval for explicit user confirmation via
 * POST /api/agent/approve. Checkpointed per thread.
 */
export function buildAgentGraph(checkpointer: AgentCheckpointer) {
  return new StateGraph(AgentState)
    .addNode("load_context", loadContextNode)
    .addNode("agent_loop", agentLoopNode)
    .addNode("understand_request", understandRequestNode)
    .addNode("validate_context", validateContextNode)
    .addNode("clarification", clarificationNode)
    .addNode("tool_execution", toolExecutionNode)
    .addNode("validate_results", validateResultsNode)
    .addNode("checkout_preview", checkoutPreviewNode)
    .addNode("approval", approvalNode)
    .addNode("order_placement", orderPlacementNode)
    .addNode("response", responseNode)
    .addEdge(START, "load_context")
    .addConditionalEdges("load_context", routeAfterLoadContext, {
      agent_loop: "agent_loop",
      understand_request: "understand_request",
    })
    .addConditionalEdges("agent_loop", routeAfterAgentLoop, {
      approval: "approval",
      validate_results: "validate_results",
      response: "response",
    })
    .addEdge("understand_request", "validate_context")
    .addConditionalEdges("validate_context", routeAfterValidate, {
      clarification: "clarification",
      checkout_preview: "checkout_preview",
      tool_execution: "tool_execution",
      response: "response",
    })
    .addEdge("clarification", "response")
    .addEdge("tool_execution", "validate_results")
    .addConditionalEdges("checkout_preview", routeAfterPreview, {
      approval: "approval",
      response: "response",
    })
    .addConditionalEdges("approval", routeAfterApproval, {
      order_placement: "order_placement",
      response: "response",
    })
    .addEdge("order_placement", "validate_results")
    .addEdge("validate_results", "response")
    .addEdge("response", END)
    .compile({ checkpointer });
}

export type AgentGraph = ReturnType<typeof buildAgentGraph>;
