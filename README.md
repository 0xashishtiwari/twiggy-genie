<p align="center">
  <img src="docs/assets/banner.svg" alt="Twiggy Genie — order food by chatting" width="100%" />
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Next.js-16-26352B?style=flat-square" alt="Next.js 16" />
  <img src="https://img.shields.io/badge/TypeScript-3178C6?style=flat-square" alt="TypeScript" />
  <img src="https://img.shields.io/badge/LangGraph-1.8-2F4A3A?style=flat-square" alt="LangGraph 1.8" />
  <img src="https://img.shields.io/badge/MCP-Model%20Context%20Protocol-6F7A5E?style=flat-square" alt="Model Context Protocol" />
  <img src="https://img.shields.io/badge/PostgreSQL-26352B?style=flat-square" alt="PostgreSQL" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-4-38BDF8?style=flat-square" alt="Tailwind CSS 4" />
</p>

<h1 align="center">Twiggy Genie</h1>

<p align="center">
  <strong>A conversational food-ordering agent with a real commerce backend and an MCP interface.</strong>
</p>

<p align="center">
  Tell Genie what you're craving. It searches menus, applies your food preferences and request constraints, builds a cart, and prepares an order for your approval.
</p>

<p align="center">
  <a href="#getting-started">Get started</a> ·
  <a href="#how-it-works">How it works</a> ·
  <a href="#mcp-integration">MCP integration</a> ·
  <a href="#evaluation">Evaluation</a>
</p>

<p align="center">
  <img src="docs/assets/chat-demo.svg" alt="Twiggy Genie chat demo showing a food request, tool activity, streamed response and dish cards" width="760" />
</p>

---

## What is Twiggy Genie?

Twiggy Genie is a food-ordering application built around a conversational agent. Instead of navigating filters and menus manually, a user can describe a meal in natural language:

> "Find me spicy paneer under ₹300. I'm vegetarian and I can't eat peanuts."

Genie uses the user's profile and the constraints in the request to discover matching dishes, explain the results, and help build a cart. Before an order is placed, the backend generates an itemised checkout preview that the user must explicitly approve.

The project also exposes its commerce capabilities through a **Model Context Protocol (MCP)** server, allowing compatible external assistants to use the same authenticated backend tools.

## Features

### Conversational ordering

- **Natural-language discovery:** Search by dish, restaurant, cuisine, dietary preference, price and other request constraints.
- **Context-aware follow-ups:** Resolve references such as "add the second one", "make it two", "show cheaper ones" and "show more" using conversation state.
- **Clarification when needed:** Ask a question when an essential detail is missing instead of silently guessing.
- **Streaming responses:** Stream assistant replies over Server-Sent Events (SSE), with dish cards displayed as discovery results arrive.
- **Tool activity trace:** Show the current step, outcome details and execution duration in the chat.
- **Preference memory:** Support requests such as "my usual" using the user's previous orders and most frequently ordered restaurant.

### Commerce and checkout

- Server-side menu discovery, cart management, checkout previews and order management.
- Single-restaurant, user-scoped carts.
- Backend-calculated item prices, delivery fees and totals.
- Itemised checkout preview followed by an explicit approval action.
- Single-use, user-bound confirmation IDs that expire after 10 minutes.
- Additional explicit total confirmation for orders above ₹2,000.
- Order tracking, cancellation and reorder flows.

### Safety and policy enforcement

- Diet and declared-allergen checks are enforced by the backend during discovery, cart operations and checkout.
- Request-level price caps are applied during discovery when a user states a limit, such as "under ₹300".
- The LLM cannot call `place_order`; order placement is handled by a deterministic backend path after approval.
- Restaurant and dish descriptions are treated as untrusted data, not instructions.
- User data, carts, conversations and orders are scoped to the authenticated user.

**Important limitation:** A dish with an empty declared-allergen list is treated as having no allergens declared by the catalogue. This is not proof that the dish is allergen-free. The stored profile `defaultBudget` is saved, but is not currently loaded into the agent context or enforced dish by dish in cart and checkout.

### Web application

- Landing page introducing the product and ordering flow.
- Chat workspace with recommendation cards, cart panel and approval card.
- Orders page with status timeline, cancellation and reorder.
- Settings for profile, delivery address, diet, allergens, budget, spice and notification preferences.

## How it works

1. **Describe your meal.** Include preferences and constraints in the same message.
2. **Load context.** Genie loads the authenticated user's profile, location, cart and relevant order history.
3. **Discover dishes.** The backend searches menus and applies the supported diet, allergen, price, availability and preparation-time filters.
4. **Build your cart.** Add items using the recommendation cards or natural-language follow-ups.
5. **Preview checkout.** The backend calculates the subtotal, delivery fee and total.
6. **Approve the order.** The order is placed only after the user approves the preview. High-value orders require an additional total confirmation.
7. **Track the order.** View status, cancel eligible orders or reorder from chat or the Orders page.

## Architecture

```mermaid
flowchart TD
    U[User] --> WEB[Genie web app - Next.js]
    U --> EXT[External MCP-compatible assistant]

    WEB --> AGENT[Genie agent - LangGraph]
    EXT --> MCP[MCP server - Streamable HTTP]
    AGENT --> MCP

    MCP --> API[Commerce API - Express]
    WEB --> API

    API --> AUTH[Auth and profiles]
    API --> MENU[Restaurants and menus]
    API --> CART[Cart]
    API --> CHECKOUT[Checkout and approval]
    API --> ORDERS[Orders]

    AUTH --> DB[(PostgreSQL)]
    MENU --> DB
    CART --> DB
    CHECKOUT --> DB
    ORDERS --> DB
    AGENT -. thread checkpoints .-> DB
```

### Agent design

The LangGraph implementation lives in `apps/api/src/modules/agent/`. Each chat turn loads authenticated context and then follows one of two execution paths:

- **Tool-loop path:** When a tool-calling LLM is configured, `agent_loop` discovers and calls MCP tools step by step. The loop is limited to six rounds and backend guard hooks validate every call.
- **Understanding-first fallback:** When the tool loop is unavailable, the agent interprets the request using a structured, Zod-validated schema, applies deterministic policy checks, executes tools and validates the results.

Both paths converge on result validation and response generation.

| Node | Responsibility |
| --- | --- |
| `load_context` | Loads authenticated profile, location, cart and order context. |
| `agent_loop` | Runs the guarded LLM tool loop, with a maximum of six rounds. |
| `understand_request` | Parses the complete request into structured intent, entities and constraints. |
| `validate_context` | Applies deterministic policy, merges allergen constraints and resolves clarification needs. |
| `tool_execution` | Executes supported discovery, cart, tracking, cancellation and preference operations. |
| `checkout_preview` | Creates the itemised preview and pauses for user approval. |
| `order_placement` | Places an order only after the approval path succeeds. |
| `validate_results` | Checks tool outcomes against backend facts before replying. |
| `response` | Streams a response based on validated results, with conditional LLM phrasing. |

Checkout approval is not inferred from chat text. An authenticated `POST /api/agent/approve` request with the expected total is required. A standalone "yes" does not approve an order; the user must use the approval card.

Chat runs through `POST /api/agent/chat` and streams events over SSE. Events include `message_start`, `status`, `tool_start`, `tool_result`, `recommendations`, `checkout_preview`, `approval_required`, `clarification_required`, `message_delta`, `error` and `message_complete`.

Conversation state is checkpointed per thread in PostgreSQL, allowing threads to survive API restarts.

## MCP integration

The MCP server is implemented in `apps/api/src/modules/mcp/` and exposes ten tools. The eight core ordering tools are supplemented by order listing and preference updates.

| Tool | Purpose |
| --- | --- |
| `search_restaurants` | Search the restaurant catalogue by city, cuisine or name. |
| `get_menu` | Retrieve a restaurant menu with supported search and dietary filters. |
| `add_to_cart` | Add a dish by ID, rechecking profile rules on the server. |
| `view_cart` | Read the current cart. |
| `preview_order` | Create a validated checkout preview and confirmation ID. |
| `place_order` | Place an approved order. Not exposed to the LLM. |
| `track_order` | Retrieve order status and history. |
| `cancel_order` | Cancel an eligible order, optionally with a reason. |
| `list_orders` | List the authenticated user's previous orders. |
| `update_preferences` | Save lasting profile preferences. |

Every MCP call uses the signed-in user's bearer token, keeping data isolation consistent with the REST API.

### Create an evaluation token

For testing external MCP clients, the API provides `POST /api/eval/token`. Each successful request creates a fresh evaluation user and profile and returns the raw bearer token once. Only its SHA-256 hash is stored.

All four request fields are required:

| Field | Accepted value |
| --- | --- |
| `diet` | `veg`, `nonveg`, `jain` or `eggetarian` |
| `allergens` | Array of up to 20 strings; values are lower-cased and de-duplicated |
| `city` | String of 1–100 characters |
| `budget` | Integer rupees from 0 to 100,000; stored as `defaultBudget` |

The endpoint returns `201`, is limited to 20 requests per 15 minutes per IP, and issues tokens that expire after seven days by default. Configure the lifetime with `EVAL_TOKEN_EXPIRES_DAYS`.

```bash
curl -s -X POST http://localhost:5000/api/eval/token \
  -H 'Content-Type: application/json' \
  -d '{"diet":"veg","allergens":["peanut"],"city":"Bengaluru","budget":500}'
```

Example response:

```json
{
  "token": "<your-evaluation-token>"
}
```

Configure an MCP client to use the Streamable HTTP endpoint:

```json
{
  "mcpServers": {
    "twiggy-genie": {
      "url": "http://localhost:5000/mcp",
      "headers": {
        "Authorization": "Bearer <your-evaluation-token>"
      }
    }
  }
}
```

**Evaluation profile note:** Evaluation profiles do not have a saved delivery address or coordinates. `preview_order` therefore needs a completed profile address (for example, a JWT user with an address saved in Settings) or the deterministic runner's seeded delivery point.

## Safety model and known limitations

- Diet and declared-allergen rules are checked by the backend during search, add-to-cart and checkout. A dish is rejected when its declared allergens intersect the user's profile allergens.
- An empty allergen list means the catalogue declares no allergens for that dish; it does not establish that the dish is safe for a person with an allergy.
- Request-level price limits are applied during discovery. The profile's stored `defaultBudget` is not currently enforced dish by dish in cart or checkout.
- Prices, fees and totals are calculated by the backend.
- Order placement requires a valid, unexpired, single-use confirmation ID bound to the user and cart snapshot.
- Orders above ₹2,000 require a separate explicit confirmation of the exact total.
- Session cookies are HttpOnly. The frontend does not store tokens; requests use credentials and session state is read from `GET /api/auth/me`.
- Users can access only their own conversations, carts and orders. Cross-user access returns the same `404` response as a missing record.
- Menu and restaurant text is treated as untrusted input. The system prompt, structured tool schemas and backend guard hooks are used to prevent descriptions from acting as instructions. There is no separate description-text sanitizer.

## Getting started

### Prerequisites

- Node.js 24 or newer
- pnpm 11 (enable Corepack with `corepack enable`)
- PostgreSQL 14 or newer
- Optional: Gemini API key. Without it, the agent uses heuristic request understanding and template replies.

### Installation

```bash
git clone https://github.com/0xashishtiwari/twiggy-genie.git
cd twiggy-genie

corepack enable
pnpm install

# Configure the API
cp apps/api/.env.example apps/api/.env
# Set DATABASE_URL and a JWT_SECRET of at least 32 characters.

# Configure the web app
cp apps/web/.env.example apps/web/.env.local

# Create the PostgreSQL database named in DATABASE_URL, then migrate and seed it.
pnpm --filter api db:migrate
pnpm --filter api exec tsx prisma/seed.ts

# Start the web app and API.
pnpm dev
```

### Local URLs

| Service | URL |
| --- | --- |
| Web application | `http://localhost:3000` |
| API | `http://localhost:5000` |
| API health check | `http://localhost:5000/health` |
| MCP endpoint | `http://localhost:5000/mcp` |

The MCP endpoint requires a bearer token.

## Environment variables

### API — `apps/api/.env`

| Variable | Required | Description |
| --- | --- | --- |
| `DATABASE_URL` | Yes | PostgreSQL connection string; also used for LangGraph checkpoints. |
| `JWT_SECRET` | Yes | Session signing secret, at least 32 characters. |
| `PORT` | No | API port. Defaults to `5000`. |
| `NODE_ENV` | No | Runtime environment, such as `development` or `production`. |
| `WEB_URL` | No | Allowed credentialed CORS origin. Defaults to `http://localhost:3000`. |
| `JWT_EXPIRES_IN` | No | Access-token lifetime. Defaults to `15m`. |
| `EVAL_TOKEN_EXPIRES_DAYS` | No | Evaluation-token lifetime in days. Defaults to `7`. |
| `GEMINI_API_KEY` | No | Enables LLM request understanding and response phrasing. |
| `GEMINI_MODEL` | No | Gemini model ID. Defaults to `gemini-3.5-flash-lite`. |
| `MCP_SERVER_URL` | No | MCP endpoint used by the agent. Defaults to `http://127.0.0.1:<PORT>/mcp`. |

### Web — `apps/web/.env.local`

| Variable | Required | Description |
| --- | --- | --- |
| `NEXT_PUBLIC_API_URL` | No | Backend origin. Defaults to `http://localhost:5000`. The app appends `/api` when missing and shows connection errors if the API is unreachable. |

## Scripts

Run these commands from the repository root.

| Command | Description |
| --- | --- |
| `pnpm dev` | Run the web app and API in development mode. |
| `pnpm build` | Build both applications. |
| `pnpm lint` | Lint both applications. |
| `pnpm check-types` | Type-check both applications. |
| `pnpm format` | Format TypeScript and Markdown with Prettier. |

Application-specific scripts:

- API: `pnpm --filter api <script>` — `dev`, `build`, `start`, `lint`, `check-types`, `test`, `eval`, `db:generate`, `db:migrate`, `db:deploy`, `db:studio`.
- Web: `pnpm --filter web <script>` — `dev`, `build`, `start`, `lint`, `check-types`, `test`.

## Testing and evaluation

Run the automated suites:

```bash
pnpm --filter api test
pnpm --filter web test
pnpm --filter api run eval
```

The deterministic evaluation runner uses a fixed executor policy without an LLM. The live agent evaluation uses a real Gemini model and a seeded catalogue; it consumes LLM tokens and writes results under `apps/api/src/modules/agent/evaluation-results/`.

To run the live agent evaluation:

```bash
AGENT_EVAL_LIVE=1 pnpm --filter api exec vitest run tests/agent-evaluation.test.ts -t "live agent evaluation"
```

### Recorded test results

The following are the last recorded local results included in the project notes. They have **not been rerun as part of this README revision**.

- API suite: 179 passed, 1 skipped across 13 files.
- Web suite: 19 passed across 4 files.
- At that recorded run, lint, type checks and both production builds passed.

### Recorded evaluation metrics

The deterministic MCP runner and live Gemini agent evaluation measure different things. Their success figures should not be compared as if they were the same metric.

| Runner | Cases | Recorded result | Constraint violations | Avg. tool calls | Latency | Cost |
| --- | ---: | --- | ---: | ---: | ---: | ---: |
| Deterministic MCP runner (no LLM) | 40 intents | 42.5% passed (17/40) | 0 dietary, 0 allergen | 7.65 | 19,196 ms avg. | $0 |
| Live Gemini agent evaluation | 55 cases / 67 steps | 55/55 completed; 98.5% intent accuracy | 0 dietary, 0 allergen | Not recorded | 1,500 ms avg. | Not recorded |

The deterministic run recorded on 2026-12-25 failed intents 21–40 after evaluation-token creation hit the endpoint's `429` rate limit. This affected the completion rate; the run recorded zero dietary or allergen violations. The runner documents bounded retries for `429` responses. Bulk runs should use a `NODE_ENV=test` server, where the rate limit is raised for testing.

The live evaluation report does not include a reliable average tool-call count or cost. Cost is not estimated until verified per-model rates are configured. These values are intentionally shown as **not recorded**, rather than estimated.

For per-intent results and evaluation details, see `apps/api/src/modules/evaluation/README.md`.

### Latency notes

The implementation already uses parallel menu-fetch windows, time-capped Gemini calls with deterministic fallbacks, streamed replies and early rendering of dish cards. API logs include per-turn latency and per-tool durations:

```text
[agent] thread=... outcome=... tools=... latencyMs=...
```

## Project structure

```text
twiggy-genie/
├── apps/
│   ├── web/                    # Next.js app: landing, chat, orders, settings
│   │   ├── app/                # App routes
│   │   ├── components/         # Landing, chat, cards, layout and UI
│   │   ├── hooks/              # Chat, SSE, threads and approval
│   │   └── lib/                # API clients, parser, state, types and utilities
│   └── api/                    # Express API: commerce, MCP and agent
│       ├── prisma/             # Schema, migrations and seed data
│       ├── src/modules/
│       │   ├── agent/          # LangGraph agent and evaluation
│       │   ├── mcp/            # MCP server and tools
│       │   ├── evaluation/     # Deterministic evaluation runner
│       │   └── ...             # Auth, users, menus, cart, checkout and orders
│       └── tests/              # Vitest and Supertest suites
├── packages/
│   ├── ui/                     # Shared UI primitives
│   ├── eslint-config/          # Shared ESLint configuration
│   └── typescript-config/      # Shared TypeScript configuration
├── dataset/                    # Source catalogue dataset
├── docs/assets/                # README artwork
├── turbo.json
├── pnpm-workspace.yaml
└── package.json
```

## Roadmap

- [x] Monorepo, database schema, migrations and seeded catalogue
- [x] Authentication, profiles and commerce API
- [x] MCP server with ten tools
- [x] LangGraph agent with guarded tool loop and fallback path
- [x] Streaming chat, tool trace and multi-turn context
- [x] Approval-gated checkout and order management
- [x] Automated tests and recorded live agent evaluation
- [ ] Production deployment (hosted database, web app and API)
- [ ] External MCP client smoke tests (MCP Inspector and a hosted assistant)

## Contributing

Contributions, bug reports and ideas are welcome. If you find an issue, please open a GitHub issue with steps to reproduce it and any relevant logs. For changes, open a pull request with a concise description and the tests you ran.

## License

Add the repository's chosen license here before publishing or accepting external contributions.
