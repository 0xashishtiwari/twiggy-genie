# Twiggy Genie MCP Server

An MCP (Model Context Protocol) server that exposes the existing Twiggy Genie
commerce backend to external AI clients. It is a thin protocol adapter: every
tool delegates to the same service functions the REST API uses
(restaurants, menu, cart, checkout, orders). No business logic is duplicated
and no REST endpoint changes behavior.

- Endpoint: `POST /mcp` (plus `GET`/`DELETE` for the Streamable HTTP session)
- SDK: official `@modelcontextprotocol/sdk` (TypeScript), Streamable HTTP transport
- Validation: Zod, reusing the existing REST request schemas where they exist
- Auth: Bearer tokens verified by the existing auth infrastructure

## Architecture

```
apps/api/src/modules/mcp/
  index.ts                  public exports
  mcp.server.ts             McpServer factory + production service wiring
  mcp.transport.ts          Express router: Streamable HTTP sessions at /mcp
  mcp.auth.ts               Bearer verification -> request-scoped MCP context
  mcp.context.ts            McpAuthContext + McpServices (injected deps) types
  mcp.errors.ts             tool success/error result shaping (no internals leak)
  mcp.schemas.ts            MCP output DTO schemas (picked fields, no raw rows)
  tools/
    search-restaurants.tool.ts
    get-menu.tool.ts
    add-to-cart.tool.ts
    view-cart.tool.ts
    preview-order.tool.ts
    place-order.tool.ts
    track-order.tool.ts
    cancel-order.tool.ts
```

Tool registration (`mcp.server.ts`, one file per tool) is separate from
transport initialization (`mcp.transport.ts`). Each tool is a closure over:

- an `McpAuthContext` derived from the verified bearer token at session
  creation — this is the only source of user identity, and
- an `McpServices` bag holding the existing module services
  (`restaurant.service`, `menu.service`, `cart.service`,
  `checkout.service`, `order.service`), injected so unit tests can mock them.

The transport is stateful: `POST /mcp` with an `initialize` request creates a
session (`mcp-session-id` response header) bound to the authenticated user.
Subsequent POSTs, the GET SSE stream, and `DELETE` session termination are
routed to that session's transport. Sessions live in memory (single instance,
like the existing rate limiter) and do not survive a restart; clients simply
re-initialize.

## Authentication and authorization

Every `/mcp` request — including GET and DELETE — must carry
`Authorization: Bearer <token>`. Two credential types already issued by this
API are accepted, verified by the exact helpers the REST middleware uses
(`verifyAccessBearerToken` / `verifyEvalBearerToken` in
`src/middleware/auth.middleware.ts`):

| Token            | How to obtain                                                                                                  | Notes                                                                                                                                                                                                                                                                                                                                         |
| ---------------- | -------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Web access JWT   | `POST /api/auth/login` (token is set as the `access_token` HttpOnly cookie; use its value as the Bearer token) | Longer-lived (`JWT_EXPIRES_IN`, default 7d). Signature, expiry, session revocation/expiry and token-hash match are all checked server-side.                                                                                                                                                                                                   |
| Evaluation token | `POST /api/eval/token` with `{diet, allergens, city, budget}`                                                  | Opaque random token (default 7 days). This is the path the auth middleware already documents for MCP clients. Its profile starts with no saved delivery address; `preview_order` then derives a city delivery point, or saves an address passed as tool arguments — use a JWT user with a saved address (web Settings or `PATCH /api/users/me`) for the full checkout flow. |

JWT-shaped tokens (containing `.`) are verified as JWTs only; opaque tokens
are verified by session hash. Expired, revoked, malformed and unknown tokens
are rejected with 401 before any tool runs.

Authorization rules:

- The user ID comes only from the verified token/session. **No tool accepts a
  `userId` argument**, and unknown arguments are stripped by Zod validation.
- Sessions are bound to the user who initialized them; presenting another
  user's session ID is rejected as "Session not found".
- Cart, checkout and order services enforce ownership themselves (another
  user's cart items, confirmations and orders return the same not-found error
  as nonexistent ones). The MCP layer never widens that.
- Nothing sensitive is returned or logged by tools: no tokens, password
  hashes, delivery coordinates, database metadata or stack traces. Unexpected
  errors are logged server-side and reported to the client as a generic
  tool error.

## Tools

All tools return a human-readable text summary plus `structuredContent`
matching the tool's declared output schema. Failures are tool errors
(`isError: true`) with a client-safe message. Prices, dietary rules and
totals are always recomputed by the backend services — never taken from
client arguments.

### `search_restaurants`

Discover restaurants. Delegates to `restaurantService.listRestaurants`.

| Input           | Type          | Notes                                                                                                             |
| --------------- | ------------- | ----------------------------------------------------------------------------------------------------------------- |
| `city`          | string?       | Case-insensitive exact city match. Omit for all cities.                                                           |
| `query`         | string?       | Name substring search.                                                                                            |
| `cuisine`       | string?       | Case-insensitive exact cuisine match.                                                                             |
| `minRating`     | number? (0–5) |                                                                                                                   |
| `maxPrice`      | number? (₹)   | Menu-based filter added at the MCP layer: restaurant must have ≥1 dish at or below this price.                    |
| `vegFriendly`   | boolean?      | Menu-based filter: restaurant must have ≥1 vegetarian dish. Combined with `maxPrice`, one dish must satisfy both. |
| `priceBand`     | int? (1–4)    | Exact price-band filter, same as the REST API.                                                                    |
| `page`, `limit` | int           | Defaults 1 / 20, max limit 100.                                                                                   |

Output: `{ items: Restaurant[], page, limit, total, totalPages }` where each
restaurant includes `isOpen`/`isAvailable`. Closed restaurants are included
(check the flag before ordering).

### `get_menu`

Fetch one restaurant's menu. Delegates to `menuService.getRestaurantMenu`
(or `menuService.searchDishes` when `search` is given, since the menu service
has no name-search parameter). Unknown restaurants return a not-found error,
same as REST.

| Input              | Type                                                              | Notes                                                                                                                                       |
| ------------------ | ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `restaurantId`     | string (required)                                                 | From `search_restaurants`.                                                                                                                  |
| `search`           | string?                                                           | Dish-name substring.                                                                                                                        |
| `vegType`          | `veg` \| `egg` \| `nonveg`?                                       |                                                                                                                                             |
| `jainFriendly`     | boolean?                                                          |                                                                                                                                             |
| `excludeAllergens` | string[]?                                                         | Excludes dishes declaring these allergens (case-insensitive). Dishes with no declared allergens are not proof of safety for a real allergy. |
| `sortBy`           | `rating` \| `price_asc` \| `price_desc` \| `prep_time` \| `name`? | Default `rating` (repository order). Other values sort the full filtered menu in the MCP layer before pagination.                           |
| `page`, `limit`    | int                                                               | Defaults 1 / 25.                                                                                                                            |

Output: `{ restaurantId, items: Dish[], page, limit, total, totalPages }`.

### `add_to_cart`

Add a dish to the authenticated user's cart. Delegates to
`cartService.addItem`, which rechecks dish availability, restaurant openness,
single-restaurant cart consistency, the max quantity of 20 per dish, and the
user's diet/allergen profile, always at server catalogue prices.

Input (the existing `addToCartSchema`): `dishId` (required), `quantity`
(1–20, default 1). Output: the updated cart (see `view_cart`).

### `view_cart`

Return the authenticated user's cart via `cartService.getCart`. No inputs.

Output: `{ id|null, restaurant|null, items: [{id, dishId, dishName, quantity,
unitPrice, itemTotal}], subtotal, totalItemCount }`.

### `preview_order`

Generate a checkout preview via `checkoutService.createPreview`. Optional
inputs `deliveryAddress`/`latitude`/`longitude`: when the user provided an
address, pass it here (it is saved to their profile). Omitted values fall
back to the saved profile address, then to a derived city delivery point,
so preview also works for accounts with no saved address (fresh signups,
evaluation tokens).

The service revalidates the cart, diet/allergens, restaurant openness and
current prices; computes the delivery fee (free at/above ₹499 subtotal,
otherwise by price band) and total; and stores a hashed confirmation bound to
the user and a cart snapshot, expiring after 10 minutes.

Output: `{ confirmationId, expiresAt, restaurant, items (with priceChanged
flags), subtotal, deliveryFee, total, requiresAdditionalConfirmation,
deliveryAddress, estimatedDeliveryMinutes, estimatedDeliveryAt }`.

Show the total to the user and get explicit approval before calling
`place_order`. If `requiresAdditionalConfirmation` is true (total above
₹2,000), the user must explicitly confirm that total as a separate step.

### `place_order`

Place an order from a preview confirmation. Delegates to
`checkoutService.confirmOrder` — the same code path as
`POST /api/checkout/confirm`, in one transaction: confirmation ownership and
expiry, cart-snapshot and total equality (any cart/price change since preview
is rejected), dietary revalidation, and atomic one-time consumption, so a
confirmation can never create two orders or be replayed.

Input (the existing `confirmOrderSchema`): `confirmationId` (required),
`highValueConfirmed` (boolean, default false).

Approval rule: for totals above ₹2,000 the backend rejects the call unless
`highValueConfirmed` is true. **Only set it after the user has explicitly
confirmed the preview total — never infer approval from the conversation.**
(The flag is the existing REST approval mechanism; the backend enforces its
presence and records `highValueConfirmedAt`, but cannot verify provenance
beyond the authenticated session — MCP clients must ask the human first.)
For totals at or below ₹2,000 the confirmation ID is the credential, and the
tool must still only be called after the user explicitly approves the preview.

Output: `{ id, status, restaurantId, subtotal, deliveryFee, total,
deliveryAddress, estimatedDeliveryAt, items, createdAt }`.

### `track_order`

Track one of the user's orders. Combines `orderService.trackOrder` (status,
history, ETA) with `orderService.getOrder` (items, totals, restaurant,
address). Another user's order returns the same not-found error as a missing
one. Delivery coordinates are not included.

Input: `orderId` (UUID, required).
Output: `{ orderId, status, estimatedDeliveryAt, placedAt, history,
restaurant, items, subtotal, deliveryFee, total, deliveryAddress, createdAt,
updatedAt, cancellable }` where `cancellable` is true only for `PLACED` /
`ACCEPTED`.

### `cancel_order`

Cancel an eligible order via `orderService.cancelOrder` (ownership enforced;
only `PLACED`/`ACCEPTED` can cancel; cancelling an already-cancelled order is
idempotent and returns it unchanged).

Input: `orderId` (UUID, required), `reason` (string?, max 500 chars).
Output: the updated order (same shape as `track_order`'s order fields).

Tool annotations advertise this honestly: search/menu/view/track are
read-only; add/preview/place mutate state and are not idempotent (place is
replay-safe via atomic confirmation consumption); cancel is destructive but
idempotent.

## Running locally

```bash
# from the repo root; requires a reachable DATABASE_URL in apps/api/.env
pnpm install
pnpm --filter api dev        # http://localhost:5000 (PORT from .env, default 5000)
```

Get a bearer token (pick one — see Authentication above):

```bash
# Evaluation token (7 days; checkout derives a city delivery point if needed)
curl -s -X POST http://localhost:5000/api/eval/token \
  -H 'Content-Type: application/json' \
  -d '{"diet":"veg","allergens":[],"city":"Bengaluru","budget":500}'
# -> {"token":"..."}

# Or a web JWT: create an account (optionally set a delivery address in Settings), log in,
# and copy the access_token cookie value from the login response.
curl -s -X POST http://localhost:5000/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"you@example.com","password":"..."}'   # see Set-Cookie: access_token=...
```

## MCP Inspector setup

```bash
npx @modelcontextprotocol/inspector
# opens http://localhost:6274
```

In the Inspector connection panel:

- Transport Type: **Streamable HTTP**
- URL: `http://localhost:5000/mcp`
- Headers: add `Authorization` = `Bearer <token from above>`

Then **Connect → Tools → List Tools** should show the eight tools above.
Example calls and expected results:

1. `search_restaurants` `{"city":"Bengaluru","minRating":4.5}`
   → structured `items[]` of rated Bengaluru restaurants with `isAvailable`.
2. `get_menu` `{"restaurantId":"R001","vegType":"veg"}`
   → vegetarian dishes only.
3. `add_to_cart` `{"dishId":"D0001","quantity":2}` → cart with subtotal.
4. `view_cart` `{}` → the same cart from the token's user (a second token
   sees an empty cart).
5. `preview_order` `{}` → totals plus a `confirmationId` (10 min expiry).
   Uses the saved profile address, arguments you pass, or a derived city delivery point.
6. `place_order` `{"confirmationId":"<id from step 5>"}` → `status: "PLACED"`.
   Repeating the same call returns a tool error ("already used").
7. `track_order` `{"orderId":"<id from step 6>"}` → `PLACED` with history.
8. `cancel_order` `{"orderId":"<id>","reason":"test"}` →
   `status: "CANCELLED"` (while still `PLACED`/`ACCEPTED`).

Without an `Authorization` header the endpoint returns HTTP 401; with an
expired/revoked token it also returns 401.

## Tests

Following the repo convention, MCP tests live with the other API tests:

```bash
pnpm --filter api test          # vitest; uses the in-memory fake Prisma client
pnpm --filter api exec vitest run tests/mcp.test.ts        # HTTP integration
pnpm --filter api exec vitest run tests/mcp-unit.test.ts   # in-memory, mocked services
```

Integration tests drive the real Express app over Streamable HTTP (init →
`notifications/initialized` → `tools/call`) against the fake Prisma client,
covering auth failures, tool registration, user/cart/order isolation,
restaurant consistency, dietary/allergen rechecks, confirmation expiry,
cart-change invalidation, explicit approval above ₹2,000, duplicate
placement, unauthorized tracking and ineligible cancellation. Unit tests use
the SDK `InMemoryTransport` with mocked services to prove context-bound
delegation, `userId`-spoofing resistance, and error sanitization.

## Security considerations and limitations

- Authentication is required for every MCP request; there is no anonymous
  mode and no tool trusts client-supplied identity, prices, or dietary rules.
- Sessions and the MCP rate limit (300 req/min/IP, in-memory) are
  single-instance only; use a shared store and sticky load balancing before
  running multiple API instances.
- `highValueConfirmed` is enforced by the backend for totals above ₹2,000
  but is, as in the REST API, a client-sent boolean. Its integrity depends on
  the MCP client asking the human; a compromised or careless client holding
  the user's token could set it. Treat bearer tokens as full credentials.
- Evaluation-token profiles start with no delivery address. `preview_order`
  derives a city delivery point for them; pass `deliveryAddress` (and
  coordinates) as tool arguments, or use a JWT account with a Settings
  address, when an exact address is required.
- The app-level JSON body limit (16kb) applies to MCP requests too; tool
  payloads are far smaller than that in normal use.
- `maxPrice`/`vegFriendly` restaurant filters and non-default menu sorts are
  applied in the MCP layer over service results (the existing services have
  no equivalents); on very large catalogues the menu-filter path pages
  through candidate restaurants, so prefer adding a city/cuisine filter.
