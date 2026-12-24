# API Reference

Base URL (local): `http://localhost:5000`

All JSON responses use one of these shapes:

- Success: `{ "success": true, "message": "...", "data": { ... } }`
- Error: `{ "success": false, "message": "..." }` (validation errors add
  `errors: [{ "field": "...", "message": "..." }]`)
- Evaluation token success is the documented exception:
  `{ "token": "..." }`

## Health

### GET /health

```json
{ "success": true, "message": "Twiggy Genie API is running" }
```

## Auth

### POST /api/auth/signup

Rate limited. Body:

```json
{ "name": "Test User", "email": "test@example.com", "password": "StrongPassword123" }
```

- Email is normalized (trimmed, lowercased). Password: 8+ chars, at least
  one letter and one number.
- `201` with `{ user, profile }`. `409` if the email is registered.
  `400` on validation failure.

### POST /api/auth/login

Rate limited. Body:

```json
{ "email": "test@example.com", "password": "StrongPassword123" }
```

- `200` with `{ user, profile }` and sets the HttpOnly `access_token`
  cookie (JWT, default 15m expiry, backed by a revocable session).
- `401` with a generic "Invalid email or password" for unknown emails and
  wrong passwords alike.

### POST /api/auth/logout

Authenticated. Revokes the current session and clears the cookie.
`200` on success.

### GET /api/auth/me

Authenticated (cookie or `Authorization: Bearer <jwt>`). Returns the
current `{ user, profile }`. `401` without a valid, unrevoked session.

## Users

### GET /api/users/me

Authenticated. Same payload as `/api/auth/me`.

### PATCH /api/users/me

Authenticated. All fields optional; at least one updatable field required.

```json
{
  "name": "Test User",
  "city": "Bengaluru",
  "deliveryAddress": "14 100 Feet Road, Indiranagar",
  "latitude": 12.9716,
  "longitude": 77.5946,
  "diet": "jain",
  "allergens": ["peanut", "dairy"],
  "defaultBudget": 500
}
```

- `diet`: `veg | nonveg | jain | eggetarian`
- `allergens`: max 20 strings; normalized to lowercase, trimmed, de-duplicated.
- `latitude`: -90..90, `longitude`: -180..180 (both nullable to clear).
- `defaultBudget`: integer 0..100000 (whole rupees).
- `phone`: optional formatted number, nullable to clear.
- `spicePreference`: `mild | medium | hot`.
- `notifications`: boolean order updates toggle.
- Unknown fields (including `id`) are ignored and never applied.
- `200` with the updated `{ user, profile }`; `400` on validation failure
  or an empty update.

## Evaluation

### POST /api/eval/token

Rate limited. Creates a fresh evaluation user + profile on every call and
returns a raw bearer token once; only its SHA-256 hash is stored
(expiry: `EVAL_TOKEN_EXPIRES_DAYS`, default 7 days).

Request (strict: missing or unknown fields are rejected):

```json
{ "diet": "veg", "allergens": ["peanut", "dairy"], "city": "Bengaluru", "budget": 500 }
```

Response `201`:

```json
{ "token": "generated-token" }
```

`diet`: `veg | jain | eggetarian | nonveg`. `budget`: integer >= 0.
Present the token as `Authorization: Bearer <token>`; a future MCP server
resolves it to the created user through `authenticateEvalToken`. Never
send a user ID with it: identity comes from the token record only.

## Restaurants

Catalogue data is seeded from the root `/dataset` files; IDs (`R001`,
`D0001`, ...) are preserved exactly.

### GET /api/restaurants

Query parameters (all optional):

| Parameter | Meaning |
|---|---|
| `page` / `limit` | Pagination (default 1 / 20, max limit 100) |
| `search` | Case-insensitive substring match on name |
| `city` | Case-insensitive exact match (Bengaluru, Mumbai, Delhi, Hyderabad, Chennai, Pune) |
| `cuisine` | Case-insensitive exact match |
| `minRating` | Minimum rating, 0 to 5 |
| `priceBand` | 1 to 4 |
| `isOpen` | `true` / `false` availability filter |

Returns `{ items, page, limit, total, totalPages }`. Each item includes
`isOpen` and an `isAvailable` alias with the same value.

### GET /api/restaurants/:restaurantId

Returns one restaurant, or `404` when it does not exist.

## Menu and dishes

### GET /api/restaurants/:restaurantId/menu

Returns that restaurant's dishes (highest rated first), or `404` when the
restaurant does not exist. Filters: `vegType` (`veg | egg | nonveg`),
`jainFriendly` (`true | false`), `spiceLevel` (0-5), `maxPrice`,
`allergen` (exclude dishes declaring this allergen), `excludeAllergens`
(comma-separated list). Note: dishes with an empty allergen list in the
dataset declare no allergens; empty metadata must never be treated as
proof a dish is safe for a real allergy.

### GET /api/dishes

Search across the catalogue. Parameters: `q` (name substring), plus all
menu filters above including `restaurantId`. Paginated like restaurants.

### GET /api/dishes/:dishId

Returns one dish, or `404` when it does not exist. `price` is a number
(rupees), `vegType` is `veg | egg | nonveg`.

## Cart

All cart endpoints require authentication (cookie or Bearer JWT).
One active cart per user, one restaurant per cart. Prices always come
from the server-side catalogue (`unitPrice` snapshot at add time);
client-supplied prices are never accepted.

### GET /api/cart

Returns the current cart: `{ id, restaurant, items, subtotal, totalItemCount }`.
Items carry `id`, `dishId`, `dishName`, `quantity`, `unitPrice`, and
`itemTotal`. A user with no cart gets
`{ id: null, restaurant: null, items: [], subtotal: 0, totalItemCount: 0 }`.

### POST /api/cart/items

Body: `{ "dishId": "D0001", "quantity": 2 }` (quantity optional, default 1,
max 20 per dish). Adds the dish or increments its quantity when already
present. Fails with `404` for unknown dishes, `409` when the restaurant
is closed or the cart already holds another restaurant's dishes, and
`403` when the dish conflicts with the user's diet or declared allergens.

### PATCH /api/cart/items/:itemId

Body: `{ "quantity": 3 }` (1 to 20). Quantity zero is rejected with
`400`; use DELETE to remove. Other users' items return `404`.

### DELETE /api/cart/items/:itemId

Removes one item and returns the updated cart.

### DELETE /api/cart

Clears all items but keeps the (now empty) cart.

## Checkout

Two-step flow: preview creates a single-use confirmation, confirm
places the order. Direct placement without preview is impossible.

### POST /api/checkout/preview

Authenticated. Uses the active cart and saved profile (delivery
address and coordinates are required). Revalidates restaurant
availability, dishes, diet and allergens, and recalculates prices
server-side. Delivery fee is free at or above ₹499 subtotal, otherwise
₹30/₹40/₹45/₹60 by price band 1-4. ETA estimate: longest dish prep
time + Haversine travel time at 25 km/h + 10 minute buffer.

Returns `201` with `confirmationId` (raw, shown once; only its SHA-256
hash is stored), itemized preview with current prices, totals,
`requiresAdditionalConfirmation` (true above ₹2,000), and expiry
(10 minutes). Errors: `400` empty cart or missing delivery details,
`403` diet/allergen conflicts, `409` closed restaurant or unavailable
dish.

### POST /api/checkout/confirm

Body: `{ "confirmationId": "...", "highValueConfirmed": false }`.
Verifies ownership, expiry (`410` when expired), single use, and that
the cart snapshot and total are unchanged since preview. Orders above
₹2,000 additionally require `highValueConfirmed: true`. On success
(`201`) the order is created atomically with item snapshots, the
confirmation is consumed, and the cart becomes `CHECKED_OUT`.
Replays return `409`; changed carts return `409` and need a new preview.

## Orders

All order endpoints require authentication and only ever return the
caller's own orders (other users' orders answer `404`).

### GET /api/orders

Cursor pagination, newest first. Parameters: `limit` (1-50, default 20),
`cursor` (last order id from the previous page), `status`
(PLACED | ACCEPTED | PREPARING | OUT_FOR_DELIVERY | DELIVERED | CANCELLED).
Returns `{ items, nextCursor, hasMore }`; each item includes a restaurant
summary and item summaries.

### GET /api/orders/:orderId

Complete order: restaurant details, item snapshots, subtotal, delivery
fee, total, delivery address/coordinates, estimated delivery time,
cancellation fields.

### GET /api/orders/:orderId/track

Returns current status, estimated delivery time, and the full status
history (`previousStatus` is `null` for the initial PLACED entry).

### POST /api/orders/:orderId/cancel

Optional body `{ "reason": "..." }`. Only PLACED and ACCEPTED orders can
be cancelled (`409` afterwards). Cancelling an already-cancelled order
is idempotent and returns it unchanged.

### Lifecycle simulator

Orders advance PLACED → ACCEPTED (20s) → PREPARING (40s) →
OUT_FOR_DELIVERY (60s) → DELIVERED (90s) via a background tick every
5 seconds. Every transition is guarded and written to
`OrderStatusHistory` in the same transaction; cancelled and delivered
orders never advance.

## Errors

| Status | Meaning |
|---|---|
| 400 | Validation failed (see `errors[]`) |
| 401 | Missing, invalid, expired, or revoked credentials |
| 404 | Unknown route or missing resource |
| 409 | Conflict (for example duplicate email) |
| 429 | Rate limit exceeded |
| 500 | Internal server error (generic message; details logged server-side) |
