<p align="center">
  <img src="docs/assets/banner.svg" alt="Twiggy Genie. Order food by chatting." width="100%" />
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Next.js%2016-26352B?style=flat-square" alt="Next.js 16" />
  <img src="https://img.shields.io/badge/TypeScript-3178C6?style=flat-square" alt="TypeScript" />
  <img src="https://img.shields.io/badge/LangGraph-1.8-2F4A3A?style=flat-square" alt="LangGraph" />
  <img src="https://img.shields.io/badge/MCP-Model%20Context%20Protocol-6F7A5E?style=flat-square" alt="Model Context Protocol" />
  <img src="https://img.shields.io/badge/PostgreSQL-26352B?style=flat-square" alt="PostgreSQL" />
  <img src="https://img.shields.io/badge/Tailwind%20CSS-4-38BDF8?style=flat-square" alt="Tailwind CSS 4" />
</p>

Tell Genie what you want to eat, in your own words. It searches live menus, checks your diet, allergens and budget on the server, builds your cart, and shows a preview you approve before anything is ordered. The same commerce backend and MCP tools are available to Genie in the browser and to other MCP-compatible assistants.

<p align="center">
  <img src="docs/assets/chat-demo.svg" alt="Animated demo: a food request, a live tool trace, a streamed reply and dish cards" width="760" />
</p>

## Contents

- [Features](#features)
- [How ordering works](#how-ordering-works)
- [Architecture](#architecture)
- [Agent design](#agent-design)
- [MCP tools](#mcp-tools)
- [Safety rules](#safety-rules)
- [Getting started](#getting-started)
- [Environment variables](#environment-variables)
- [Scripts](#scripts)
- [Testing and evaluation](#testing-and-evaluation)
- [Project structure](#project-structure)

## Features

**Conversational agent**

- Understanding-first LangGraph pipeline: a deterministic context loader, one structured LLM understanding call, a deterministic policy node, tool execution, result validation, then the reply.
- Replies stream word by word over SSE, with dish cards appearing as soon as search results arrive.
- Readable tool trace in the chat: live step label, per-step outcome detail (for example "6 items" or a total) and durations, progress while running.
- Follow-ups resolved from conversation state instead of guesswork: "add the second one", "make it two", "show cheaper ones" (priced below the cheapest shown dish), "show more" (already-shown dishes excluded), "something like what I ordered yesterday".
- Clarification only when something essential is actually missing. "I'm hungry" goes straight to a profile-aware shortlist.
- Food discovery runs menu fetches in parallel windows and distinguishes genuine zero results from backend failures.
- Preference memory: "my usual" and "your usual from <restaurant>?" re-add the latest order at your most frequently ordered restaurant. Greetings can suggest it naturally, and the sidebar carries a "Your usual" shortcut card.

**Commerce and safety**

- Server-side enforcement of diet, allergens and budget on every dish shown or added. Undeclared allergen info is never treated as safe.
- Orders are placed only after an itemised preview and an explicit approval tap. Confirmation ids are user-bound, expire after 10 minutes, and are single-use.
- Orders above ₹2,000 need an extra explicit total confirmation.
- The LLM never gets `place_order`. Placement is a deterministic node that runs only after approval.
- Restaurant and dish text is treated as untrusted data. Instructions hiding in menu descriptions are ignored.
- Carts are single-restaurant, user-scoped, and every price comes from the backend.

**Web app**

- Landing page that explains the flow and entry points.
- Chat with structured recommendation cards, cart panel, approval card and retryable errors.
- Orders page with a live status stepper (Placed to Delivered), status timeline fetched from the backend, cancel with reason, and reorder.
- Settings for profile, delivery address, diet, allergens, usual budget, spice preference and notification preference.
- One shared ivory and forest theme across landing, chat, orders and settings.

## How ordering works

1. You describe what you want, including constraints in the same sentence: "Spicy paneer under ₹300, no peanuts, I'm vegetarian."
2. Genie loads your profile, diet, allergens, city, cart and past orders, then interprets the request against that context.
3. Matching dishes are filtered on the server by diet, allergens, price, availability and prep time.
4. Cards show the real dishes. Add with the card buttons or by chatting ("add the second one").
5. Checkout builds a preview with subtotal, delivery fee and total. Fees are calculated by the backend.
6. You approve or reject the preview. Only approval places the order.
7. Track or cancel in chat or on the Orders page. Statuses refresh from the backend.

## Architecture

```mermaid
flowchart TD
    U["User"] --> C["External MCP assistant"]
    U --> G["Genie web app (Next.js)"]
    C --> MCP["MCP server (Streamable HTTP)"]
    G --> AGENT["Genie agent (LangGraph)"]
    AGENT --> MCP
    MCP --> API["Commerce API (Express)"]
    API --> AUTH["Auth and profiles"]
    API --> CAT["Restaurants and menus"]
    API --> CART["Cart"]
    API --> CO["Checkout preview and approval"]
    API --> ORD["Orders"]
    AUTH --> DB[("PostgreSQL")]
    CAT --> DB
    CART --> DB
    CO --> DB
    ORD --> DB
    AGENT -.->|"thread checkpoints"| DB
```

Order lifecycle:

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

## Agent design

The graph lives in `apps/api/src/modules/agent/` and runs per chat turn:

| Node                                                      | Type                            | Job                                                                                                                                                                                                                                                                   |
| --------------------------------------------------------- | ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `load_context`                                            | Deterministic                   | Loads profile (diet, allergens, city, location), usual-from-past-orders, from the authenticated user only. Failures become a policy error, never a guess.                                                                                                             |
| `understand_request`                                      | LLM (structured, Zod-validated) | One call that interprets the complete message: goal, intent, entities, constraints, reference resolution from conversation facts. Never executes anything. Heuristic fallback with the same schema when no key is configured or the call fails or times out (4s cap). |
| `validate_context`                                        | Deterministic policy            | Merges profile allergens with request constraints (union, never override), canonicalises city, applies budget caps, drops hallucinated dish ids, decides clarification.                                                                                               |
| `tool_execution` / `checkout_preview` / `order_placement` | Deterministic                   | Calls MCP tools with real database ids. Discovery, cart, tracking, cancellation, preference updates, usual re-add. Menu fetches run in parallel windows.                                                                                                              |
| `validate_results`                                        | Deterministic                   | Verifies outcomes before replying: recommendations exist and respect price caps, cart/order results are real, errors carry a specific message. Unverifiable success is downgraded to an error.                                                                        |
| `response`                                                | Template, plus conditional LLM  | Deterministic wording from backend facts, streamed word by word. A second LLM call runs only for recommendation outcomes where natural phrasing adds value, with the template as fallback.                                                                            |

Checkout preview pauses the graph on an approval interrupt. Only an authenticated `POST /api/agent/approve` with the exact expected total resumes it into deterministic placement. Chat runs over SSE at `POST /api/agent/chat`; events are `message_start`, `status`, `tool_start`, `tool_result` (with duration and outcome detail), `recommendations`, `checkout_preview`, `approval_required`, `message_delta` and `message_complete`. Conversation state is checkpointed per thread in PostgreSQL, so threads survive API restarts.

## MCP tools

The MCP server (`apps/api/src/modules/mcp/`) exposes eight authenticated tools over Streamable HTTP. Every call runs with the signed-in user's bearer token, so data isolation matches the REST API.

| Tool                 | Purpose                                                               |
| -------------------- | --------------------------------------------------------------------- |
| `search_restaurants` | Query the restaurant catalogue by city, cuisine or name               |
| `get_menu`           | Get a restaurant menu with search, diet, Jain and allergen filters    |
| `add_to_cart`        | Add a dish by id, rechecking profile rules on the server              |
| `view_cart`          | Read the current cart                                                 |
| `preview_order`      | Build a validated preview with totals and a one-time confirmation id  |
| `place_order`        | Place an approved order. Never exposed to the LLM; approval node only |
| `track_order`        | Get live order status and history                                     |
| `cancel_order`       | Cancel an eligible order, with an optional reason                     |

## Safety rules

- Diet and allergen rules are enforced by the backend on search, add-to-cart and checkout. LLM output cannot override them.
- Prices, fees and totals are computed server-side. The agent never invents numbers.
- `place_order` requires a valid, unexpired, single-use confirmation id bound to the user and cart snapshot.
- Totals above ₹2,000 require a separate explicit confirmation of the exact total.
- Session cookies are HttpOnly. The frontend never stores tokens; every request sends credentials and session state comes from `GET /api/auth/me`.
- Users can only access their own conversations, carts and orders. Cross-user access returns the same 404 as a missing record.
- Menu and restaurant text is untrusted input. Embedded instructions in descriptions are ignored by design (and covered by tests).

## Getting started

Prerequisites:

- Node.js 24 or newer
- pnpm 11 (via Corepack: `corepack enable`)
- PostgreSQL 14 or newer
- Optional: a Gemini API key. Without one the agent uses its deterministic heuristic understanding and template replies.

```bash
git clone https://github.com/0xashishtiwari/twiggy-genie.git
cd twiggy-genie

pnpm install

# Backend environment
cp apps/api/.env.example apps/api/.env
# edit DATABASE_URL and set a JWT_SECRET of at least 32 characters

# Frontend environment
cp apps/web/.env.example apps/web/.env.local

# Database: create the database named in DATABASE_URL, then migrate and seed
pnpm --filter api db:migrate
pnpm --filter api exec tsx prisma/seed.ts

# Run everything (web on :3000, api on :5000) or start apps separately
pnpm dev
```

Useful URLs once running:

- Web app: http://localhost:3000
- API: http://localhost:5000 (health at `/health`)
- MCP endpoint: http://localhost:5000/mcp (Streamable HTTP, Bearer token required)

## Environment variables

Backend (`apps/api/.env`):

| Variable                  | Required | Purpose                                                                     |
| ------------------------- | -------- | --------------------------------------------------------------------------- |
| `DATABASE_URL`            | Yes      | PostgreSQL connection string (also used for LangGraph checkpoints)          |
| `JWT_SECRET`              | Yes      | Session signing secret, at least 32 characters                              |
| `PORT`                    | No       | API port, default `5000`                                                    |
| `NODE_ENV`                | No       | `development` or `production`                                               |
| `WEB_URL`                 | No       | Allowed credentialled CORS origin, default `http://localhost:3000`          |
| `JWT_EXPIRES_IN`          | No       | Access token lifetime, default `15m`                                        |
| `EVAL_TOKEN_EXPIRES_DAYS` | No       | Evaluation token lifetime in days                                           |
| `GEMINI_API_KEY`          | No       | Enables LLM understanding and phrasing. Without it, heuristic fallback runs |
| `GEMINI_MODEL`            | No       | Gemini model id, default `gemini-3.5-flash-lite`                            |
| `MCP_SERVER_URL`          | No       | MCP endpoint the agent calls, defaults to `http://127.0.0.1:<PORT>/mcp`     |

Frontend (`apps/web/.env.local`):

| Variable              | Required | Purpose                                                                                                                                                    |
| --------------------- | -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_API_URL` | No       | Backend origin. Defaults to `http://localhost:5000`. The app appends `/api` when missing and shows connection errors instead of mock data when unreachable |

## Scripts

Root (Turborepo wires both apps):

| Command            | What it does                                 |
| ------------------ | -------------------------------------------- |
| `pnpm dev`         | Run web and api in watch mode                |
| `pnpm build`       | Build both apps                              |
| `pnpm lint`        | Lint both apps                               |
| `pnpm check-types` | Typecheck both apps                          |
| `pnpm format`      | Format TypeScript and Markdown with Prettier |

API (`pnpm --filter api <script>`): `dev`, `build`, `start`, `lint`, `check-types`, `test`, `eval`, `db:generate`, `db:migrate`, `db:deploy`, `db:studio`.

Web (`pnpm --filter web <script>`): `dev` (port 3000), `build`, `start`, `lint`, `check-types`, `test`.

## Testing and evaluation

```bash
pnpm --filter api test      # backend suite (agent, MCP, cart, checkout, orders, auth, evaluation)
pnpm --filter web test      # frontend unit tests (SSE parser, recommendations, API helpers)
pnpm --filter api run eval  # 40-intent deterministic evaluation runner against a running server
```

Last full local run: API suite 175 passed and 1 skipped across 13 files (agent suite alone is 41 tests, covering discovery, multi-turn references, usual-order memory, approval security, prompt injection in seeded descriptions, and HTTP SSE). Web suite: 19 passed across 4 files. Lint and typecheck are clean in both apps, and both production builds pass.

The deterministic evaluation runner (`apps/api/src/modules/evaluation/`) executes 40 intents against the real backend and MCP server with a fixed executor policy (no LLM), then writes JSON and Markdown reports to `apps/api/src/modules/evaluation/results/`. A separate agent-level evaluation lives in `apps/api/src/modules/agent/agent-evaluation.ts` with recorded reports in `apps/api/src/modules/agent/evaluation-results/`. The first recorded deterministic run passed 17 of 40 intents with zero diet or allergen violations; several failures trace to documented dataset constraints rather than runtime errors. Details and per-intent results are in `apps/api/src/modules/evaluation/README.md`.

Note on latency work already in: menu fetches run in parallel windows, Gemini calls are time-capped with deterministic fallbacks, replies stream word by word, and dish cards render as soon as discovery results arrive instead of waiting for the full turn. The server log prints per-turn `latencyMs` and per-tool durations (`[agent] thread=... outcome=... tools=... latencyMs=...`), which is the fastest way to see where a slow turn spent its time.

## Project structure

```text
twiggy-genie/
├── apps/
│   ├── web/            # Next.js app: landing, chat, orders, settings, cart
│   │   ├── app/        # Routes: /, /chat, /orders, /settings, /login, /signup
│   │   ├── components/ # landing, chat, cards, layout, views, auth, ui
│   │   ├── hooks/      # use-chat (SSE consumption, threads, approval)
│   │   └── lib/        # API clients, SSE parser, store, types, utils
│   └── api/            # Express API: commerce, MCP server, agent
│       ├── prisma/     # Schema, migrations, seed (120 restaurants, 3,000 dishes)
│       ├── src/modules/
│       │   ├── agent/  # LangGraph agent: context, understanding, policy, execution, response
│       │   ├── mcp/    # MCP server and its eight tools
│       │   ├── evaluation/   # 40-intent deterministic evaluation runner
│       │   ├── auth/ users/ restaurants/ menu/ cart/ checkout/ orders/
│       │   └── evaluation backend services per domain
│       └── tests/      # Vitest + Supertest suites (fake Prisma, stub LLM)
├── packages/
│   ├── ui/             # Shared UI primitives (button, card, code)
│   ├── eslint-config/  # Shared ESLint config
│   └── typescript-config/  # Shared TS configs
├── dataset/            # Source catalogue dataset used by the seed
├── docs/assets/        # Animated SVG artwork used by this README
├── turbo.json
├── pnpm-workspace.yaml
└── package.json
```

## Roadmap

Done: monorepo, Prisma schema and migrations, seeded catalogue, auth and profiles, commerce API, MCP server with all eight tools, Genie agent with streaming replies and tool trace, multi-turn context and preference memory, approval-gated checkout, orders with live tracking, evaluation suite.

Next:

- [ ] Run the live Gemini evaluation end to end and publish accuracy and latency numbers
- [ ] Production deployment (hosted database, web and API builds)
- [ ] External MCP client smoke tests (Inspector and one hosted assistant)
