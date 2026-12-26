# Twiggy Genie web

Next.js (App Router) frontend. The UI is fully wired to the real backend in
`apps/api` — catalogue, cart, checkout (via the Genie agent approval flow),
orders and profile settings all read/write the API. There is no mock-data
fallback: if the API is unreachable the UI shows an error with retry.

## Local setup

```bash
# from the repo root
pnpm install

# backend (terminal A) — needs DATABASE_URL/JWT_SECRET in apps/api/.env
pnpm --filter api exec tsx prisma/seed.ts    # catalogue: 120 restaurants / 3,000 dishes
pnpm --filter api dev                        # http://localhost:5000

# frontend (terminal B)
cp apps/web/.env.example apps/web/.env.local # NEXT_PUBLIC_API_URL=http://localhost:5000
pnpm --filter web dev                        # http://localhost:3000
```

For the agent's LLM replies, also set `GEMINI_API_KEY` in `apps/api/.env`
(see `apps/api/src/modules/agent/README.md`); without it the agent uses
deterministic fallbacks.

## Commands

```bash
pnpm --filter web dev          # development server (:3000)
pnpm --filter web build        # production build
pnpm --filter web start        # production server
pnpm --filter web lint
pnpm --filter web check-types
pnpm --filter web test         # vitest unit tests (SSE parser, errors, matching, streaming client)
```

## Architecture

```
lib/api/
  client.ts       axios instance; base URL from NEXT_PUBLIC_API_URL (+/api), credentials included
  types.ts        backend DTOs (envelope, cart, orders, agent preview)
  errors.ts       ApiClientError: status/message/field-errors normalization (401/403/404/409/410/500…)
  auth.ts         signup/login/logout/me + profile update
  catalogue.ts    restaurants + dishes (real fields only, no fabricated display data)
  cart.ts         backend cart CRUD — the server is the price source of truth
  orders.ts       order list mapping, tracking, cancellation, active-status helper
  agent.ts        SSE chat client (fetch + AbortController) and approve call
  sse-parser.ts   incremental SSE parser (chunk boundaries, CRLF, comments, partial JSON)
lib/store/app-context.tsx  React Query-backed cart/orders + auth-derived profile
lib/store/auth-context.tsx cookie session via /auth/me (React Query)
hooks/use-chat.ts          agent conversation: thread restore, streaming events,
                           tool-activity steps, approval state, retry/stop
```

Backend endpoints used: `/auth/*`, `/users/me`, `/restaurants`, `/dishes`,
`/restaurants/:id/menu`, `/cart`, `/cart/items`, `/cart/items/:itemId`,
`/checkout/*` is **not** called directly by the UI (placement happens only
through the agent approval flow), `/orders`, `/orders/:id`,
`/orders/:id/track`, `/orders/:id/cancel`, `/agent/chat` (SSE),
`/agent/approve`.

## Authentication

The backend sets an HttpOnly `access_token` cookie (Lax in development,
`SameSite=None; Secure` in production). The frontend never stores tokens in
`localStorage`; every request sends credentials and session state comes from
`GET /api/auth/me`. Protected routes redirect to `/login?next=…` and return
the user to the intended page after login. Expired sessions surface as 401s
and the auth query revalidates guards immediately.

The backend allows credentialled CORS only from `WEB_URL`
(default `http://localhost:3000`) — keep the web app on that origin in dev.

## SSE integration

`POST /api/agent/chat` is consumed with `fetch` + a `ReadableStream` reader
(not `EventSource`, so cookies and abort work): an incremental parser
handles split chunks, multiple events per chunk and CRLF framing. Event
handling in `use-chat`: `message_start` (adopts the backend thread id),
`status`/`tool_start`/`tool_result` (compact tool activity, no private
reasoning), `checkout_preview`, `approval_required` (renders the approval
card), `error` (retryable bubble), `message_complete` (final text, dish/
restaurant cards matched by name against the real catalogue, cart/orders
cache invalidation). Duplicate sends are guarded; an in-flight turn can be
stopped from the composer; failed turns offer retry.

Thread restore: the latest thread snapshot per user is kept in
`localStorage` (thread id + messages, approval confirmation ids stripped);
reopening a conversation reuses the same backend LangGraph thread, so
multi-turn context survives reloads. The backend remains authoritative for
conversation state.

## Checkout & approval

The chat panel's Preview button (and saying "checkout" in chat) runs the
agent checkout flow: the backend preview arrives as an
`approval_required` event and renders an itemised approval card (restaurant,
items, subtotal, delivery fee, total, expiry, delivery address). Nothing is
ordered until the user presses **Approve & place order**, which calls
`POST /api/agent/approve` with the thread id, the exact expected total, and
— for totals above ₹2,000 — an explicit high-value confirmation checkbox.
Expired previews and changed-cart failures surface as card errors; the cart
and order queries refresh after placement. The frontend never calls MCP
tools or the REST checkout-confirm endpoint directly.

## Orders

Order list/detail come from `/api/orders`; expanding an order polls
`/orders/:id/track` every 15s only while the order is active
(PLACED→DELIVERED lifecycle, cancelled orders stop polling). Cancellation
is available for PLACED/ACCEPTED orders with an optional reason.

## Testing

Vitest unit tests cover the SSE parser (chunk splits, CRLF, comments,
multi-line data, flush), API error normalization, the streaming client
(chunked reads, pre-stream HTTP errors, credentials/body), and catalogue
name matching for recommendation cards. Backend behavior (auth, cart,
checkout, agent approval security) is covered by the API suite in
`apps/api/tests/`. There are no DOM component tests (no testing-library in
this repo); the production build (`next build`) plus type/lint checks gate
the UI.
