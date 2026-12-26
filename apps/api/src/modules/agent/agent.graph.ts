import { END, START, StateGraph } from "@langchain/langgraph";
import type { AgentStateType } from "./agent.state";
import { AgentState } from "./agent.state";
import type { AgentCheckpointer } from "./agent.checkpointer";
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

function routeAfterApproval(state: AgentStateType): string {
  return state.approvalStatus === "approved" ? "order_placement" : "response";
}

/**
 * Genie graph (understanding-first):
 * load_context (deterministic profile/usual) -> understand (single
 * structured LLM planning call, never executes) -> validate_context
 * (deterministic policy) -> clarification | checkout preview |
 * tool execution -> validate_results (deterministic result checks)
 * -> response. Checkout still interrupts at approval for explicit
 * user confirmation via POST /api/agent/approve. Checkpointed per
 * thread.
 */
export function buildAgentGraph(checkpointer: AgentCheckpointer) {
  return new StateGraph(AgentState)
    .addNode("load_context", loadContextNode)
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
    .addEdge("load_context", "understand_request")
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
