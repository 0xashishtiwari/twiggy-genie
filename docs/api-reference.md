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

## Errors

| Status | Meaning |
|---|---|
| 400 | Validation failed (see `errors[]`) |
| 401 | Missing, invalid, expired, or revoked credentials |
| 404 | Unknown route or missing resource |
| 409 | Conflict (for example duplicate email) |
| 429 | Rate limit exceeded |
| 500 | Internal server error (generic message; details logged server-side) |
