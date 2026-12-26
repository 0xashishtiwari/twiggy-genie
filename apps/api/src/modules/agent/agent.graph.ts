import { END, START, StateGraph } from "@langchain/langgraph";
import type { AgentStateType } from "./agent.state";
import { AgentState } from "./agent.state";
import type { AgentCheckpointer } from "./agent.checkpointer";
import { approvalNode } from "./nodes/approval.node";
import { checkoutPreviewNode } from "./nodes/checkout-preview.node";
import { clarificationNode } from "./nodes/clarification.node";
import { orderPlacementNode } from "./nodes/order-placement.node";
import { responseNode } from "./nodes/response.node";
import { toolExecutionNode } from "./nodes/tool-execution.node";
import { understandRequestNode } from "./nodes/understand-request.node";
import { validateContextNode } from "./nodes/validate-context.node";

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
 * Genie graph:
 * understand -> validate -> (clarification | checkout preview |
 * tool execution) -> approval interrupt -> deterministic placement
 * -> response. Checkpointed per thread; interrupts pause execution
 * until POST /api/agent/approve resumes with an explicit decision.
 */
export function buildAgentGraph(checkpointer: AgentCheckpointer) {
  return new StateGraph(AgentState)
    .addNode("understand_request", understandRequestNode)
    .addNode("validate_context", validateContextNode)
    .addNode("clarification", clarificationNode)
    .addNode("tool_execution", toolExecutionNode)
    .addNode("checkout_preview", checkoutPreviewNode)
    .addNode("approval", approvalNode)
    .addNode("order_placement", orderPlacementNode)
    .addNode("response", responseNode)
    .addEdge(START, "understand_request")
    .addEdge("understand_request", "validate_context")
    .addConditionalEdges("validate_context", routeAfterValidate, {
      clarification: "clarification",
      checkout_preview: "checkout_preview",
      tool_execution: "tool_execution",
      response: "response",
    })
    .addEdge("clarification", "response")
    .addEdge("tool_execution", "response")
    .addConditionalEdges("checkout_preview", routeAfterPreview, {
      approval: "approval",
      response: "response",
    })
    .addConditionalEdges("approval", routeAfterApproval, {
      order_placement: "order_placement",
      response: "response",
    })
    .addEdge("order_placement", "response")
    .addEdge("response", END)
    .compile({ checkpointer });
}

export type AgentGraph = ReturnType<typeof buildAgentGraph>;
