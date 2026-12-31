# Trading Demo · Backend architecture

**V1 design proposal** · [Implementation plan](../planning/plan.md) · [Task checklist](../planning/todo.md)

The browser and server use strict TypeScript. One Node.js process serves pages, handles JSON requests and relays live market updates. PostgreSQL remembers accounts, sessions and preferences. The exchange supplies prices. A server restart preserves login state but interrupts active streams.

[Server structure](#server-structure) · [Database](#database) · [Application models](#application-models) · [Authentication](#authentication) · [Preferences](#preferences) · [Market data](#market-data)

## Server structure

Arrows show who calls whom. The browser has one origin. Only the backend connects to Neon and the exchange.

```mermaid
flowchart TB
    B[Browser]
    subgraph App["Render · one Node.js process"]
        H["app.ts · node:http"]
        R["core/http/http.router.ts · method and path"]
        W["WebSocket upgrade guard"]
        G["HTTP middleware"]
        V["Page handlers and approved assets"]
        C["JSON controllers"]
        A["auth · account and session services"]
        P["preferences · repository"]
        U["User and session repositories"]
        S["Live subscriptions"]
        M["market · exchange adapter"]
    end
    B -->|HTTPS| H
    H -->|HTTP request| R
    H -->|Upgrade| W
    R --> G
    G -->|Page or asset| V
    G -->|API| C
    G -->|Resolve identity| A
    W -->|Resolve identity| A
    W -->|Accepted socket| S
    C --> A
    C --> P
    C -->|History and pairs| M
    A --> U
    U --> DB[("Neon · PostgreSQL")]
    P --> DB
    S -->|Subscribe| M
    M -->|REST and WebSocket| X["Kraken"]
```

### Module ownership

### Backend ownership

[server.ts](../../apps/server/src/server.ts) loads configuration, opens the optional PostgreSQL pool, starts listening and closes resources on shutdown. [app.ts](../../apps/server/src/app.ts) is the composition root, the place that connects repositories, services and routes. Passing dependencies in makes it possible to test an app without starting the production process. New dependencies must also be wired here.

```text
apps/server/src/
  server.ts
  app.ts
  config/
  core/http/
  infrastructure/
    database/postgres/{migrations,models}/
    logging/
  middleware/models/
  modules/
    auth/{controllers,models,repositories,services,validators}/
    pages/{handlers,models}/
  shared/models/
```

Name files by responsibility and role, such as `body.middleware.ts`. Only the two entry files above omit a role. Put feature-specific types in that feature's `models/*.model.ts` and cross-feature server types in `shared/models/`. Tests live under `apps/server/tests/{unit,integration}/` with fixtures and setup helpers under tests. Future exchange adapters belong under `infrastructure/exchanges/` once implemented.

The [router](../../apps/server/src/core/http/http.router.ts) looks up the path without its query string, then checks the method. Duplicate registrations fail at setup.

Preview and production share the [public asset list](../../shared/public-assets/src/config/public-assets.config.ts). Each entry pairs a URL with a fixed file and content type. Both servers import `@trading-demo/public-assets` independently. The package contains only metadata. The deployed server still needs the client files on disk. HTML routes stay separate so `modules/pages/pages.routes.ts` can enforce session checks. `modules/pages/handlers/static-file.handler.ts` resolves the file relative to the compiled server module and reads it asynchronously. Request paths never supply filesystem paths. HTML restricts scripts to the same origin. Unknown GET paths outside `/api` return the 404 document, while API errors remain JSON.

After a successful route match, GET handlers run directly. For POST and PATCH, [write middleware](../../apps/server/src/middleware/body.middleware.ts) checks the configured origin before reading any data. It validates the media type, counts bytes while streaming and parses UTF-8 JSON. Handlers receive the result as an `unknown` third argument and must validate their own fields. The server maps failures to [stable error codes](../../apps/server/src/core/http/http.errors.ts).

For a login request, [auth routes](../../apps/server/src/modules/auth/auth.routes.ts) check the attempt limit and call the [login controller](../../apps/server/src/modules/auth/controllers/login.controller.ts). The controller validates credentials, loads the account through the users repository and checks the password. The session service asks the sessions repository to store the digest. The route sets the cookie and sends the public user. Controllers stay independent of pg, services do not import controllers and feature SQL stays in repositories. The extra layer keeps storage details out of HTTP code.

| Proposed path | Responsibility | Boundary |
| --- | --- | --- |
| `apps/server/src/server.ts`, `apps/server/src/config/` | Validate environment, create the pool and manage process lifecycle | Keep request-specific state out of configuration |
| `apps/server/src/infrastructure/logging/` | Write request log entries | Middleware observes HTTP events and excludes secrets |
| `apps/server/src/core/` | Match HTTP methods and paths, handle errors and dispatch WebSocket upgrades | Unknown path → 404. Unsupported method → 405 |
| `apps/server/src/middleware/` | Check origins, request size, JSON type, rate limits and session cookies | Resolve the current user before protected handlers run |
| `apps/client/src/pages/`, `apps/client/src/styles/`, `apps/client/dist/js/`, `apps/client/public/` | Serve complete HTML by route and public assets by allowlist | Never expose the pages directory as static files |
| `apps/server/src/modules/pages/` | Route HTML pages and search metadata | Apply access rules before reading private templates |
| `apps/server/src/modules/auth/` | Register users, verify credentials and manage sessions | Keep password hashes and session digests private |
| `apps/server/src/modules/preferences/` | Read and update language and theme settings | Scope queries to the authenticated user |
| `apps/server/src/modules/market/` | Serve history, manage live subscriptions and release connections | Isolate provider formats in the exchange adapter |
| `apps/server/src/infrastructure/database/postgres/` | Create the shared pg pool and run ordered migrations | Feature repositories own their parameterized queries |

## Database

Each session belongs to one user. A user can have multiple active devices and may have no saved preferences. The proposed schema uses UUIDs for public account IDs and a token digest as the session lookup key.

```mermaid
erDiagram
    USERS ||--o{ SESSIONS : owns
    USERS ||--o| PREFERENCES : configures
    USERS {
        uuid id PK
        text email UK "normalized"
        text password_hash "scrypt parameters, salt and hash"
        timestamptz created_at
    }
    SESSIONS {
        bytea token_digest PK
        uuid user_id FK
        timestamptz created_at
        timestamptz expires_at
    }
    PREFERENCES {
        uuid user_id PK, FK
        text theme "system by default"
        text language "en by default"
        timestamptz updated_at
    }
```

All columns are required. Both foreign keys reference `users.id` with `ON DELETE CASCADE`. Creation timestamps default to database time. Store a single encoded scrypt record per user so each hash carries its own salt and verification parameters.

| Migration | Database rules | How to verify |
| --- | --- | --- |
| `001_users.sql` | Trim and lowercase email before lookup and insert. Enforce canonical form and uniqueness in SQL | Two concurrent registrations with case variants produce one account and one conflict |
| `002_sessions.sql` | Require `expires_at > created_at`. Index `user_id` and `expires_at` for account lookup and cleanup | Expired rows fail authorization even before cleanup runs |
| `003_preferences.sql` | Check theme against `light, dark, system` and language against `en, ka, ru`. Default to `system` and `en` | Reject unsupported values and a second row for the same account |

The [users repository](../../apps/server/src/modules/auth/repositories/users.repository.ts) trims and lowercases email addresses. Its `create` method accepts an already encoded password hash. PostgreSQL resolves concurrent inserts through the unique email constraint. The successful call returns a `PublicUser` and a duplicate returns `null`. Both `create` and `findById` select only the ID and email. Only `findCredentialsByEmail` reads the hash, keeping it separate from the public user object.

The [migration runner](../../apps/server/src/infrastructure/database/postgres/migration.runner.ts) uses one pooled connection and a transaction-scoped advisory lock. After taking the lock it reads the `public` schema comment. An absent or default comment means version zero. A marker such as `trading-demo:2` means files 001 and 002 have been applied. Unrecognized comments and versions ahead of the available files stop the run. Pending SQL and the updated comment commit together. No migration table is needed.

## Missing page preferences

Both `/404` and unknown non-API GET paths use the same HTTP 404 handler. It checks the session without extending it. The template defaults to `data-settings="guest"` so guests read and write localStorage without an account request. A valid session switches the marker to `data-settings="account"`. The response uses `no-store` and contains no session token or identity.

The marker only guides the browser. The preferences endpoint still authorizes every request. If the session expires before the initial preferences read, the missing page uses guest settings. The protected market page still redirects to login.

## TypeScript build

| Compiler project | Inputs | Output |
| --- | --- | --- |
| `apps/server/tsconfig.json` | Server source and tests with NodeNext modules | `apps/server/dist/src/` and `apps/server/dist/tests/` |
| `apps/client/src/tsconfig.json` | Browser ES modules and DOM types, no Node globals | `apps/client/dist/js/` |
| `apps/client/tsconfig.json` | Node preview tools and tests | `apps/client/dist/scripts/` and `apps/client/dist/tests/` |
| `shared/public-assets/tsconfig.json` | Public file mappings | `shared/public-assets/dist/` |
| `shared/contracts/tsconfig.json` | Public declarations only | No emitted files |

Enable `strict` and `noEmitOnError` in emitting projects. Use explicit `.js` extensions for relative runtime imports. Keep shared declarations type-only and import them with `import type`. Serve generated browser modules by allowlist. Deploy HTML, CSS, locale JSON and SQL migrations alongside the compiled output and resolve these assets from the project root.

## Application models

Import [public contracts](../../shared/contracts/src/index.d.ts) with `import type` from `@trading-demo/contracts`. The package re-exports declarations grouped by feature. Keep credential rows, session context and repository types in [auth models](../../apps/server/src/modules/auth/models/). Cross-feature server types such as the router and request log belong in [server shared models](../../apps/server/src/shared/models/). Validate request bodies, WebSocket frames and exchange responses as unknown data before using their typed values.

Map private database fields to explicit public response fields. The following examples show the proposed wire format. The account ID is abbreviated for readability.

| Model | Example | Lifetime |
| --- | --- | --- |
| Credentials | `{"email":"demo@example.com","password":"<input>"}` | Registration or login request only. Exclude from logs |
| PublicUser | `{"id":"a13f…","email":"demo@example.com"}` | Login and `GET /api/auth/me` response |
| SessionContext | `{userId, tokenDigest, expiresAt}` | Server only, derived from the cookie and session record |
| Preferences | `{"theme":"dark","language":"ka"}` | Saved per user, returned by GET and PATCH |
| TradingPair | `{"id":"BTC-USD","label":"BTC/USD"}` | Exchange adapter output |
| Candle | `{"time":1735689600,"open":100,"high":104,"low":98,"close":102}` | One interval in history or a live event |
| ApiError | `{"error":{"code":"INVALID_INPUT"}}` | Stable code for a translated browser message |

**In-memory indexes.** Map each session digest to its open sockets for logout. Map each symbol and interval to its subscribers for shared upstream feeds. Remove socket references on disconnect. Rebuild both maps through authenticated reconnects after a restart.

## Authentication

Registration and login are separate operations. `POST /api/auth/register` validates credentials, derives a salted scrypt hash and inserts a user. Return 201 without a session, 400 for invalid fields or 409 for an existing email.

The [credential validator](../../apps/server/src/modules/auth/validators/account.validator.ts) trims and lowercases email addresses. V1 accepts an unquoted ASCII local part up to 64 characters and a dotted domain with labels up to 63 characters, with 254 characters total. Registration and password verification both require 9–15 Unicode code points, preserve case and reject whitespace anywhere and unpaired surrogates.

The [password service](../../apps/server/src/modules/auth/services/password.service.ts) uses asynchronous Node.js scrypt with the [OWASP 32 MiB profile](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html#scrypt). Store `scrypt$32768$8$3$<salt>$<key>` with a fresh 16-byte salt and 32-byte derived key in hex. Verification accepts only this profile and compares keys with `timingSafeEqual`. Support existing records before changing the profile or tightening password rules.

```mermaid
sequenceDiagram
    participant B as Browser
    participant H as HTTP handler
    participant A as Session service
    participant D as PostgreSQL
    B->>H: POST /api/auth/login
    H->>H: Check origin, limits and input
    H->>A: Authenticate email and password
    A->>D: Read user by normalized email
    D-->>A: Private account record or no match
    A->>A: Verify credentials
    alt Invalid credentials
        A-->>H: Authentication failed
        H-->>B: 401 with generic error
    else Valid credentials
        A->>A: Generate random token and digest
        A->>D: Insert digest, user ID and expiry
        D-->>A: Commit confirmed
        A-->>H: Public user and token for cookie
        H-->>B: 200 with Set-Cookie
        B->>H: GET /market with cookie
        H->>A: Resolve session
        A->>D: Match digest and require unexpired row
        D-->>A: Active session
        A-->>H: Session context
        H-->>B: 200 private HTML
    end
```

The [session service](../../apps/server/src/modules/auth/services/session.service.ts) issues 32 random bytes as a hexadecimal token. The [repository](../../apps/server/src/modules/auth/repositories/sessions.repository.ts) stores only its SHA-256 digest, user ID and timestamps. The initial idle deadline is one hour from creation. Every session ends at most 24 hours after creation. Revocation deletes only the session identified by the resolved digest.

Use `resolve(token)` for passive checks, automatic reconnects and background traffic. Streaming prices never refresh the session. Server handlers may use `resolve(token, 'user')` for deliberate user actions. The server chooses the activity type. PostgreSQL updates a live session only when at least five minutes have elapsed since the previous refresh and caps the new deadline at creation plus 24 hours. Concurrent requests share the stored deadline. An action at 12:04 following a 12:00 login leaves expiry at 13:00. An action at 12:05 moves it to 13:05.

Login sends the token in a browser session cookie named `session` with Path=/, HttpOnly and SameSite=Lax. Render, production mode and HTTPS origins enable Secure. PostgreSQL determines expiry, so the cookie has no fixed deadline. The [session middleware](../../apps/server/src/middleware/session.middleware.ts) requires exactly one session cookie. GET /api/auth/me checks it passively and loads the public user by the session's user ID. Keep tokens out of JSON, logs and localStorage. Protected HTML uses `Cache-Control: no-store`. Validate the configured origin for writes and upgrades.

The [page guard](../../apps/server/src/middleware/authorize.middleware.ts) checks the cookie passively and selects the guest or signed-in handler. The [page routes](../../apps/server/src/modules/pages/pages.routes.ts) serve `market.html` only through the guarded `/market` route with `no-store` and `noindex`. The public [account script](../../apps/client/src/account.ts) requests the signed-in user's email through `GET /api/auth/me` and signs out through `POST /api/auth/logout`. Both endpoints use `requireSession` independently, so a missing session produces a JSON error and the browser returns to login.

| Access attempt | Missing or expired session | Valid session |
| --- | --- | --- |
| `GET /` | Redirect to login | Redirect to market |
| `GET /login` or `/register` | Serve form | Redirect to market |
| `GET /market` | Redirect to login | Serve dashboard |
| Protected API | 401 JSON | Run handler for session owner |
| `/ws/market` | Reject before upgrade | Accept only with matching origin |

**Logout and expiry.** After the origin and JSON checks, `POST /api/auth/logout` resolves the current cookie. The [logout controller](../../apps/server/src/modules/auth/controllers/logout.controller.ts) revokes only that session by digest. Once the deletion succeeds, the route expires the cookie with `Max-Age=0` and returns an empty 204. Other devices stay signed in. A replayed or expired cookie returns 401.

**Planned WebSocket handling.** Close a session's sockets on logout. At a socket's scheduled expiry, recheck the session passively. Reschedule if a user action extended the deadline, otherwise close the socket.

## Preferences

The [preferences routes](../../apps/server/src/modules/preferences/preferences.routes.ts) use the session cookie for both requests. Reads and invalid updates leave the idle deadline unchanged. A valid PATCH counts as user activity under the existing five-minute refresh rule. The [controller](../../apps/server/src/modules/preferences/controllers/preferences.controller.ts) passes the session user ID to the repository. Both successful responses return HTTP 200 with the full settings and `Cache-Control: no-store`.

```mermaid
flowchart LR
    G["Guest settings"] -->|Login| R["GET /api/preferences"]
    R --> Q{"Row exists?"}
    Q -->|Yes| S["Saved values"]
    Q -->|No| D["system + en"]
    S --> A["Account settings"]
    D --> A
    A -->|Change one field| P["PATCH /api/preferences"]
    P -->|Validated upsert| A
    A -->|Logout| G
```

Derive `user_id` from the session. Accept only `theme` and `language`. A patch such as `{"language":"ka"}` changes language and preserves the current theme. Apply the partial update atomically, refresh `updated_at` and return both fields. Reject empty or unknown fields with 400. Guest choices remain in the browser.

## Market data

The [market route](../../apps/server/src/modules/market/market.routes.ts) checks the session before requesting symbols. This read does not extend the idle deadline. The [Kraken adapter](../../apps/server/src/infrastructure/exchanges/exchange.adapter.ts) requests [AssetPairs](https://docs.kraken.com/api-reference/market-data/get-tradable-asset-pairs) for the [configured pairs](../../apps/server/src/infrastructure/exchanges/config/kraken.config.ts) and returns only online entries in configuration order. Kraken’s `XBTUSD` maps to ID `BTC-USD` and label `BTC/USD`. The browser never needs to know Kraken’s naming conventions.

Guests receive 401. An exchange error, an incomplete response or a five-second timeout returns 503 with `SERVICE_UNAVAILABLE`. A valid response with no online pairs returns an empty array.

The adapter maps provider symbols, timestamps and prices into the same candle shape for REST and WebSocket delivery. No price history is stored in PostgreSQL.

```mermaid
sequenceDiagram
    participant B as Browser
    participant N as Node.js
    participant X as Exchange
    B->>N: GET /api/market/symbols
    N->>X: Read supported pairs
    X-->>N: Provider symbols
    N-->>B: TradingPair array
    B->>N: Upgrade /ws/market
    N->>N: Verify origin and session
    N-->>B: 101 Switching Protocols
    B->>N: Subscribe to BTC-USD, 1m
    N->>X: Join or reuse feed
    B->>N: GET /api/market/candles?symbol=BTC-USD&interval=1m
    N->>X: Fetch history
    X-->>N: Historical bars
    N-->>B: Sorted Candle array
    loop While subscribed
        X-->>N: Provider update
        N-->>B: Normalized candle event
    end
    B->>N: Disconnect
    N->>X: Release feed if last subscriber left
```

### Message examples

Each line below represents one independent message. Prices are illustrative.

```jsonl
{"type":"subscribe","symbol":"BTC-USD","interval":"1m"}
{"type":"candle","symbol":"BTC-USD","interval":"1m","candle":{"time":1735689600,"open":100,"high":104,"low":98,"close":102}}
{"type":"status","symbol":"BTC-USD","interval":"1m","state":"stale"}
```

- **Before fetching** validate the session, symbol and interval. Reject invalid HTTP parameters with 400 and reject unsupported subscriptions before contacting the provider.
- **During loading** buffer updates for the selected pair until history arrives. Use UTC interval start in seconds as the key within that pair and interval. Sort ascending, replace equal timestamps and append newer bars.
- **On pair change** detach the previous subscription and discard late responses from the old selection.
- **On interruption** signal stale data, retry with bounded backoff and refresh missing history before replaying buffered events. End retries when the session expires.

## Decisions still open

| Decision | Resolve before |
| --- | --- |
| Exchange, supported pairs, intervals and provider limits | [Feasibility review](../planning/todo.md#feasibility) |
| Public origin, hosting budget and deployment settings | [Delivery workflow](../planning/todo.md#delivery-workflow) |

The design assumes a single running instance. Multiple instances would need coordinated logout notifications, subscription ownership and shared rate limits.
