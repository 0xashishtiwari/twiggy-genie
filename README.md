# Twiggy Genie

<p align="center">
  <img src="https://readme-typing-svg.demolab.com?font=Fira+Code&weight=600&size=28&duration=3000&pause=1000&color=F97316&center=true&vCenter=true&width=750&lines=Food+ordering+through+AI.;One+commerce+backend.;One+MCP+interface.;Every+AI+assistant." alt="Twiggy Genie" />
</p>

<p align="center">
  **Order from Twiggy through Claude, ChatGPT, Gemini or Genie.**
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Status-In%20Development-orange?style=flat-square" />
  <img src="https://img.shields.io/badge/Protocol-Model%20Context%20Protocol-blueviolet?style=flat-square" />
  <img src="https://img.shields.io/badge/Language-TypeScript-blue?style=flat-square" />
</p>

---

## Overview

Twiggy Genie brings food ordering into AI conversations.

Instead of navigating a food delivery application manually, users can tell an AI assistant what they want, and the assistant can interact with Twiggy's commerce platform through the **Model Context Protocol (MCP)**.

A user can request a meal using natural language, specify dietary preferences, allergens, budget and delivery constraints, and let the AI assistant handle the ordering workflow.

Twiggy Genie consists of three core components:

1. **Twiggy Commerce API:** A backend that manages restaurants, menus, carts and orders.
2. **Twiggy MCP Server:** Exposes commerce operations as authenticated MCP tools.
3. **Genie:** Twiggy's own AI-powered web agent that uses the same MCP tools available to external AI assistants.

The goal is simple: make Twiggy's commerce capabilities accessible from any MCP-compatible AI assistant.

## The Experience

A user can make a request like:

> Order something spicy under ₹300 that arrives in 30 minutes, no peanuts, I'm vegetarian.

The AI assistant should:

1. Understand the user's food preferences and constraints.
2. Retrieve matching options from Twiggy's catalogue.
3. Check price, availability, preparation time and delivery ETA.
4. Ensure dietary and allergen requirements are satisfied.
5. Add the selected items to the user's cart.
6. Present a complete order preview.
7. Wait for explicit approval.
8. Place the order and return its tracking information.

The assistant should ask for clarification when required instead of making unsafe assumptions.

## Architecture

```mermaid
flowchart TD
    U["User"] --> C["External AI Assistant"]
    U --> G["Genie Web Application"]

    C --> MCP["Twiggy MCP Server"]
    G --> AGENT["Genie Agent"]
    AGENT --> MCP

    MCP --> API["Twiggy Commerce API"]

    API --> AUTH["Authentication"]
    API --> CATALOGUE["Restaurants & Menus"]
    API --> CART["Cart Management"]
    API --> CHECKOUT["Checkout & Confirmation"]
    API --> ORDERS["Order Management"]

    AUTH --> DB[("PostgreSQL")]
    CATALOGUE --> DB
    CART --> DB
    CHECKOUT --> DB
    ORDERS --> DB
```

### Design Principles

- One commerce backend for every client.
- One MCP interface for external AI assistants and Genie.
- Centralized business logic and validation.
- Server-side enforcement of dietary and allergen constraints.
- Explicit user authorization before order placement.
- User-scoped carts, confirmations and orders.

## Core Components

### 1. Twiggy Commerce API

The commerce backend is the source of truth for all food ordering operations.

Responsibilities:

- User authentication and profile management.
- Restaurant and menu data access.
- Food catalogue queries and filtering.
- Cart creation and modification.
- Price calculation and delivery estimation.
- Order preview and confirmation.
- Order placement, cancellation and tracking.
- Order lifecycle simulation.

The AI agent must never bypass the commerce backend or directly modify database records.

### 2. Twiggy MCP Server

The MCP server exposes Twiggy's commerce operations to compatible AI clients.

**Available MCP tools:**

| Tool                 | Description                          |
| -------------------- | ------------------------------------ |
| `search_restaurants` | Query Twiggy's restaurant catalogue  |
| `get_menu`           | Retrieve a restaurant's menu         |
| `add_to_cart`        | Add selected dishes to a user's cart |
| `view_cart`          | Retrieve the current cart            |
| `preview_order`      | Generate a validated order preview   |
| `place_order`        | Place an explicitly approved order   |
| `track_order`        | Retrieve order status                |
| `cancel_order`       | Cancel an eligible order             |

**MCP implementation requirements:**

- Official MCP TypeScript SDK.
- Streamable HTTP transport.
- Authenticated requests using Bearer tokens.
- Typed tool input and output schemas.
- User-level data isolation.
- Compatibility with MCP Inspector and external MCP clients.

### 3. Genie AI Agent

Genie is Twiggy's own web-based AI ordering assistant.

It uses the same MCP tools exposed to external AI assistants.

**Agent capabilities:**

- Natural language food ordering.
- Multi-turn conversations.
- Order modifications and quantity changes.
- Dietary and allergen-aware selection.
- Clarification when requests are ambiguous.
- MCP tool orchestration.
- Cart preview and order approval.
- Order tracking.

The agent coordinates the workflow, while the commerce backend enforces business rules and authorization.

**Implementation:** LangChain.js + LangGraph.js in `apps/api/src/modules/agent/`, using `@langchain/mcp-adapters` 2.x to call the MCP server with the signed-in user's own bearer token (request-scoped adapters, closed after each request). Gemini (`GEMINI_API_KEY`/`GEMINI_MODEL`, default `gemini-3.5-flash-lite`) provides structured intent extraction with a deterministic heuristic fallback; a LangGraph graph (per-thread Postgres checkpointing) drives discovery, cart, checkout preview, tracking and cancellation through MCP tools. `place_order` is never exposed to the LLM: checkout pauses on a LangGraph interrupt after `preview_order`, and only an authenticated `POST /api/agent/approve` call (with the separate high-value confirmation above ₹2,000) resumes it into deterministic placement. Streaming chat is `POST /api/agent/chat` (SSE). See `apps/api/src/modules/agent/README.md`.

## Safety and Reliability

Food ordering requires reliable execution, not just a convincing AI response.

Twiggy Genie follows these rules:

- Dietary preferences are validated by the backend.
- Dishes containing declared allergens must never be added.
- Missing or unknown allergen information must not be treated as proof of safety.
- Restaurant availability is checked before checkout.
- Prices and totals are calculated server-side.
- Orders cannot be placed without explicit user approval.
- `place_order` requires a valid confirmation ID generated by `preview_order`.
- Confirmation IDs are user-bound, expire and can only be consumed once.
- Additional confirmation is required for orders above ₹2,000.
- Restaurant descriptions and other external content are treated as untrusted data.
- Users can only access their own carts and orders.

## Order Lifecycle

```mermaid
stateDiagram-v2
    [*] --> PLACED
    PLACED --> ACCEPTED
    ACCEPTED --> PREPARING
    PREPARING --> OUT_FOR_DELIVERY
    OUT_FOR_DELIVERY --> DELIVERED

    PLACED --> CANCELLED
    ACCEPTED --> CANCELLED
```

Order status transitions are managed by the backend simulator.

## Technology Stack

| Layer            | Technology                       |
| ---------------- | -------------------------------- |
| Frontend         | Next.js, React, TypeScript       |
| Styling          | Tailwind CSS, shadcn/ui          |
| Backend          | Node.js, Express 5               |
| Database         | PostgreSQL                       |
| ORM              | Prisma                           |
| AI orchestration | LangGraph.js                     |
| AI model         | Gemini                           |
| AI integration   | Model Context Protocol           |
| Validation       | Zod                              |
| Monorepo         | Turborepo, pnpm                  |
| Testing          | Vitest, Supertest, MCP Inspector |

## Project Structure

```text
twiggy-genie/
│
├── apps/
│   ├── web/                     # Genie web application
│   └── api/                     # Commerce API, MCP server and agent
│
├── packages/
│   ├── database/                # Prisma database layer
│   ├── contracts/               # Shared schemas and types
│   └── core/                    # Shared business logic
│
├── dataset/                     # Twiggy restaurant and dish dataset
│
├── evals/
│   ├── cases/                   # Evaluation scenarios
│   └── results/                 # Evaluation reports
│
├── docs/                        # Technical documentation
│
├── package.json
├── pnpm-workspace.yaml
├── turbo.json
└── tsconfig.base.json
```

## Getting Started

### Prerequisites

- Node.js
- pnpm
- PostgreSQL
- Gemini API key

### Installation

```bash
# Clone the repository
git clone https://github.com/YOUR_USERNAME/twiggy-genie.git

# Navigate to the project
cd twiggy-genie

# Install dependencies
pnpm install

# Configure environment variables
cp apps/api/.env.example apps/api/.env
```

Configure the required environment variables, including:

```env
DATABASE_URL=
GEMINI_API_KEY=
JWT_SECRET=
```

Run database migrations and start the development environment using the scripts configured in the project.

```bash
pnpm dev
```

## Evaluation

Twiggy Genie includes a dataset-driven evaluation system to test real food ordering scenarios.

The evaluation suite targets at least 25 end-to-end scenarios.

**Evaluation metrics:**

| Metric              | Purpose                                         |
| ------------------- | ----------------------------------------------- |
| Task success rate   | Measures successful completion of user requests |
| Dietary violations  | Detects incorrect dietary selections            |
| Allergen violations | Measures allergen safety failures               |
| Tool calls          | Measures tool usage efficiency                  |
| Response latency    | Measures end-to-end execution time              |
| AI API cost         | Measures model usage cost                       |

Evaluation scenarios cover normal orders, dietary restrictions, allergens, budget constraints, ambiguous requests, unavailable items and order confirmation flows.

**Running evaluations:**

```bash
pnpm --filter api exec tsx prisma/seed.ts   # seed catalogue (idempotent)
pnpm --filter api dev                        # terminal A (bulk runs: NODE_ENV=test)
pnpm --filter api run eval                   # terminal B: all 40 intents
pnpm --filter api run eval -- --ids=1,4,5,12 # subset
```

Reports are written to `apps/api/src/modules/evaluation/results/` (JSON + Markdown). The runner is deterministic — real backend and MCP execution with a fixed executor policy, no LLM — so estimated AI cost is $0; deterministic backend tests in `apps/api/tests/` cover the token contract, dietary/allergen enforcement, checkout expiry and user isolation separately.

First recorded live run (development-mode server): 17/40 passed with 0 dietary and 0 allergen violations; intents 21–40 were blocked by the `POST /api/eval/token` rate limit (20 requests/15 min/IP), which is why bulk runs use a `NODE_ENV=test` server. Intents 1, 5, 20 and 34 are infeasible in the dataset under a literal preview-total reading of `max_total` (see `apps/api/src/modules/evaluation/README.md` for the evidence and per-intent results).

## Development Roadmap

- [ ] Monorepo foundation and project configuration
- [ ] Prisma schema and database migrations
- [ ] Dataset integration and seeding
- [ ] Authentication and user profiles
- [ ] Twiggy Commerce API
- [ ] Restaurant and menu operations
- [ ] Cart and checkout workflows
- [ ] Secure order confirmation
- [ ] Order lifecycle simulator
- [ ] Streamable HTTP MCP server
- [ ] Implementation of all eight MCP tools
- [x] Genie AI agent using MCP tools
- [x] Multi-turn conversations and clarification
- [ ] Dietary and allergen guardrails
- [ ] Streaming chat interface
- [ ] External MCP client integration
- [x] Evaluation across 25+ scenarios
- [ ] Deployment and documentation

## Project Vision

**The future of commerce is not limited to applications. It is accessible through the AI assistants people already use.**

Twiggy Genie aims to make food ordering a capability that any compatible AI assistant can access through a standardized protocol.

One commerce backend. One MCP interface. Multiple AI experiences.

---

<p align="center">
  <img src="https://readme-typing-svg.demolab.com?font=Fira+Code&weight=500&size=18&duration=3000&pause=1000&color=F97316&center=true&vCenter=true&width=600&lines=One+catalogue.;One+commerce+backend.;Every+AI+assistant." alt="Twiggy Genie" />
</p>

<p align="center">
  Built for AI-powered commerce.
</p>
