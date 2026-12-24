# Twiggy Genie Backend Architecture

## Overview

The backend lives in `apps/api` inside the existing pnpm/Turborepo monorepo.
It is a Node.js + Express 5 + TypeScript (strict) service backed by
PostgreSQL through Prisma. Frontend code stays in `apps/web`; nothing from
the frontend was moved into the backend.

## Layers

Controllers are thin: they read the validated request, call a service, and
shape the HTTP response. Business rules live in services. Routes wire
middleware (rate limiting, validation, authentication) to controllers.

```text
apps/api/src
├── config/        env validation (Zod, lazy), Prisma client singleton
├── middleware/    auth, error handling, body validation, rate limiting
├── modules/
│   ├── auth/      signup, login, logout, current user
│   ├── users/     profile read/update
│   └── evaluation/ evaluation bearer-token issuance
├── routes/        /api router mounting the modules
├── utils/         ApiError type, async handler, token hashing
├── app.ts         Express app factory (helmet, cors, json, logging, health)
└── server.ts      entrypoint (dotenv, listen, graceful shutdown)
```

## Data model

Schema: `apps/api/prisma/schema.prisma`. Initial migration: `init`
(`apps/api/prisma/migrations/20260101000000_init`).

| Model | Purpose |
|---|---|
| User | Identity. Email unique, password hash nullable for future OAuth. |
| UserProfile | Dietary preference (VEG/NONVEG/JAIN/EGGETARIAN), allergens (String[]), city, phone, budget, delivery address and coordinates. One-to-one with User, cascade delete. |
| AuthSession | Server-side session record. Stores only the SHA-256 hash of the web JWT or evaluation bearer token, with expiry and optional revocation. This is what makes logout and revocation enforceable. |
| Restaurant | Catalogue row seeded later from `/dataset/restaurants.json`. Primary key is the dataset string ID (`R001`...), then city, cuisine, coordinates, rating, open hours, open flag, price band. |
| Dish | Catalogue row seeded later from `/dataset/dishes.json`. Primary key is the dataset string ID (`D0001`...). Belongs to a restaurant (cascade), `vegType` enum (VEG/EGG/NONVEG), `jainFriendly`, `spiceLevel`, `allergens String[]`, `price Decimal`, `prepMinutes`, `rating`. |
| Cart / CartItem | One user's cart with a lifecycle status (ACTIVE/CHECKED_OUT/ABANDONED). Items carry a `unitPrice` snapshot and a composite unique `(cartId, dishId)` so a dish appears once per cart. |
| Order / OrderItem | Placed order with status flow PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED (or CANCELLED), money as `Decimal`, delivery address snapshot and coordinates. Items snapshot `dishName`, `unitPrice`, and `totalPrice` so later menu changes never rewrite order history. |
| OrderConfirmation | Single-use record behind the preview → confirm flow. Stores hashes only: of the confirmation ID given to the client and of the cart snapshot reviewed, plus total amount and expiry. |
| Conversation | Conversation metadata (owner, title). Message/agent state will be stored by LangGraph's official PostgreSQL checkpointer later; there is no custom checkpoint model. |
| EvaluationIntent | One row per `dataset/intents.json` sample. Numeric dataset id preserved as unique `sourceIntentId`; `profile` and `expectedResult` stored verbatim as JSON. |

Design choices worth noting:

- Money is `Decimal(10,2)` / `Decimal(12,2)` everywhere except
  `UserProfile.defaultBudget`, which stays whole-rupee `Int` because the
  evaluation API contract (`budget: 500`) is integer-based.
- Catalogue deletes cascade restaurant → dishes. Cart and order item
  references to dishes use `Restrict`, so a dish that appears in someone's
  cart or order history cannot vanish underneath it.
- Every user-owned row (profile, sessions, carts, orders, confirmations,
  conversations) cascades from User and carries `userId`, so ownership
  checks are relational, not conventions.
- Restaurant/Dish keep their original string IDs because external tests
  reference them directly (for example `get_menu` on `R001`).

## Configuration

Validated with Zod at startup (`src/config/env.ts`), parsed lazily on first
use. See `.env.example` in `apps/api` for the full list. `.env` is gitignored.

## Running locally

```bash
pnpm install
cp apps/api/.env.example apps/api/.env   # then fill in DATABASE_URL and JWT_SECRET
pnpm --filter api exec prisma migrate deploy
pnpm --filter api run dev
```

For Neon (or any pooled Postgres), run migrations with the direct
(non-pooler) connection string if the provider offers one; pooled
endpoints are intended for runtime queries.

## Testing

`pnpm --filter api run test` runs the Vitest + Supertest suite. Tests swap
the Prisma client for an in-memory fake (`tests/fake-prisma.ts`) that
implements the exact surface the services use, including the unique-email
constraint and transactions. Route, validation, hashing, session, and
middleware logic run for real; only the database engine is substituted.

## Not yet implemented (by design)

Restaurant/menu APIs, dataset seeding, cart/checkout/orders logic, MCP
server, LangGraph agent, Gemini integration, Google OAuth. The schema and
auth layers above are shaped so those modules can be added without
restructuring authentication.

## Troubleshooting: database connection (P1001)

`Can't reach database server at ...:5432` means the API could not open a
TCP connection to Postgres at all. Common causes with Neon:

1. **Compute suspended.** Free-tier computes sleep when idle and the
   first connection wakes them, which can exceed the default timeout.
   The client now sets `connect_timeout=30` automatically, and signup,
   login, and profile reads retry transient connection errors
   (`src/utils/db-retry.ts`). Persistent failures return a clean
   `503` ("Database is temporarily unavailable") instead of a 500.
2. **Pooler endpoint.** Pooled hosts (`-pooler` in the hostname) get
   `pgbouncer=true` automatically. For migrations, prefer the direct
   (non-pooler) connection string from the Neon console.
3. **Network/DNS.** Verify reachability from the machine running the
   API, for example:
   `Test-NetConnection <host> -Port 5432` (PowerShell) or
   `pnpm --filter api exec prisma migrate status`.
