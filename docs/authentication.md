# Authentication

Twiggy Genie has two credential types. They are intentionally separate:
browser users authenticate with short-lived JWTs backed by server-side
sessions, while evaluation/MCP callers use opaque bearer tokens. Neither
path ever trusts a user ID supplied by the client.

## Web authentication (email + password)

- **Signup** `POST /api/auth/signup`
  Email is trimmed and lowercased. Passwords need 8+ characters with a
  letter and a number, and are hashed with bcrypt (cost 12). User and
  UserProfile are created in one transaction. Duplicate emails return 409.
  Password hashes are never serialized in responses.
- **Login** `POST /api/auth/login`
  Verifies the password (unknown emails are compared against a dummy hash
  so timing does not reveal registered accounts, and both cases return the
  same generic 401 message). On success the server creates an `AuthSession`
  row and signs a JWT (`{ sub, sid, type: "access" }`, default expiry 15m
  via `JWT_EXPIRES_IN`). Only the SHA-256 hash of the JWT is stored.
- **Transport.** The token is returned as an HttpOnly cookie
  (`access_token`). `Authorization: Bearer <jwt>` is also accepted for API
  clients. Production cookies use `Secure` and `SameSite=None`; local
  development uses `SameSite=Lax` without `Secure` so http://localhost works.
- **Logout** `POST /api/auth/logout` revokes the session row
  (`revokedAt` set) and clears the cookie. A revoked token is rejected on
  the next request even though its JWT signature is still valid.
- **Current user** `GET /api/auth/me` and `GET /api/users/me` return the
  authenticated user plus profile. Identity comes from the verified token
  and session row only.

### Middleware: `authenticate`

1. Reads the token from the Bearer header, falling back to the cookie.
2. Verifies JWT signature and expiry with `JWT_SECRET`.
3. Loads the `AuthSession` by `sid` and checks: exists, not revoked, not
   expired, `userId` matches the token subject, and the presented token
   hashes to the stored `tokenHash` (timing-safe comparison).
4. Attaches `{ id, email, name }` and `sessionId` to the request.

## Evaluation / MCP bearer tokens

`POST /api/eval/token` (see api-reference.md) creates a fresh user and
profile per call and returns a raw 32-byte random token once. Only its
SHA-256 hash is stored, in `AuthSession`, expiring after
`EVAL_TOKEN_EXPIRES_DAYS` (default **7 days**).

The `authenticateEvalToken` middleware resolves
`Authorization: Bearer <token>` by hashing the presented value and looking
up the session row, then attaches that user. This is the integration point
a future MCP server should use. Evaluation users have `passwordHash: null`
and generated `@eval.twiggy.local` emails; they are never reused.

## Rate limiting

A fixed-window in-memory limiter guards signup/login (10 per 15 minutes per
IP + email) and eval token creation (20 per 15 minutes). Limits are raised
under `NODE_ENV=test` for deterministic tests. For multi-instance
deployments, replace the in-memory store with Redis without changing the
middleware interface.

## Security decisions

- Passwords: bcrypt cost 12. Tokens: SHA-256 at rest (tokens are
  high-entropy random values, so a fast hash is appropriate; passwords get
  the slow KDF).
- No password, JWT, cookie, or bearer token is ever logged. Request logs
  contain method, path, status, and duration only.
- Bodies are validated with Zod and capped at 16kb. Services pick fields
  explicitly; schemas strip unknown keys, so clients cannot set `id`,
  `passwordHash`, or session fields (mass-assignment safe).
- Helmet headers, CORS restricted to `WEB_URL` with credentials, and
  generic 500 responses that do not leak internals.
