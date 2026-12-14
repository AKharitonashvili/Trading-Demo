# Trading Demo · Backend architecture

**V1 design proposal** · [Implementation plan](../tasks/plan.md) · [Task checklist](../tasks/todo.md)

The browser and server use strict TypeScript. One Node.js process serves pages, handles JSON requests and relays live market updates. PostgreSQL remembers accounts, sessions and preferences. The exchange supplies prices. A server restart preserves login state but interrupts active streams.

[Server structure](#server-structure) · [Database](#database) · [Application models](#application-models) · [Authentication](#authentication) · [Preferences](#preferences) · [Market data](#market-data)

## Server structure

Arrows show who calls whom. The browser has one origin. Only the backend connects to Neon and the exchange.

```mermaid
flowchart TB
    B[Browser]
    subgraph App["Render · one Node.js process"]
        H["server.ts · node:http"]
        R["router.ts · method and path"]
        W["WebSocket upgrade guard"]
        G["HTTP middleware"]
        V["Page handlers and approved assets"]
        C["JSON controllers"]
        A["Account and session services"]
        P["Preferences repository"]
        U["User and session repositories"]
        S["Live subscriptions"]
        M["Exchange adapter"]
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
    M -->|REST and WebSocket| X["Kraken or Binance"]
```

### Module ownership

| Proposed path | Responsibility | Boundary |
| --- | --- | --- |
| `src/server.ts`, `src/config/` | Validate environment, create the pool, wire routes and upgrades, close resources on shutdown | Keep request-specific state out of configuration |
| `src/router.ts`, `src/routes/` | Match method and pathname, select access policy and handler | Unknown path → 404. Unsupported method → 405 |
| `src/middleware/` | Check origins, request size, JSON type, rate limits and session cookies | Resolve the current user before protected handlers run |
| `src/views/`, `public/` | Serve complete HTML by route and public assets by allowlist | Never expose the views directory as static files |
| `src/controllers/`, `src/validators/` | Validate fields, invoke use cases and select public response fields | Keep SQL and provider formats outside HTTP handlers |
| `src/services/` | Hash passwords, manage sessions and normalize exchange data | Accept plain values and return application models |
| `src/repositories/`, `src/database/` | Execute parameterized SQL through the shared pg pool and run ordered migrations | Keep database records private to the server |
| `src/websocket/` | Authorize upgrades, track subscribers, forward events and release connections | Reuse the HTTP session service and exchange adapter |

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

Apply migrations in order under a transaction lock. Advance the schema version in the PostgreSQL schema comment only after successful changes. This keeps the application at three tables.

## TypeScript build

| Compiler project | Inputs | Output |
| --- | --- | --- |
| `tsconfig.server.json` | `src/`, `scripts/`, tests and Playwright configuration, NodeNext modules with project root as `rootDir` | `dist/src/server.js`, `dist/src/database/migrate.js`, compiled scripts and tests |
| `tsconfig.client.json` | `client/` as `rootDir`, ES modules and DOM types, no Node globals | Browser JavaScript under `public/js/` |

Enable `strict` and `noEmitOnError` in both projects. Use explicit `.js` extensions for relative runtime imports. Keep shared declarations type-only and import them with `import type`. Serve generated browser modules by allowlist. Deploy HTML, CSS, locale JSON and SQL migrations alongside the compiled output and resolve these assets from the project root.

## Application models

Define the public contracts in `shared/contracts.d.ts`. Keep session context, credential hashes and SQL row types inside `src/`. Validate request bodies, WebSocket frames and exchange responses as unknown data before using their typed values.

```ts
export type PublicUser = { id: string; email: string }
export type Preferences = {
  theme: 'light' | 'dark' | 'system'
  language: 'en' | 'ka' | 'ru'
}
export type TradingPair = { id: string; label: string }
export type Candle = {
  time: number
  open: number
  high: number
  low: number
  close: number
}
type Channel = { symbol: string; interval: string }
export type Subscribe = Channel & { type: 'subscribe' }
export type MarketEvent = Channel & (
  | { type: 'candle'; candle: Candle }
  | { type: 'status'; state: 'live' | 'stale' }
)
```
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

The raw session token travels in an HttpOnly, SameSite=Lax cookie with Secure enabled in production. Keep it out of JSON, logs and localStorage. Protected HTML uses `Cache-Control: no-store`. Validate the configured origin for writes and upgrades.

| Access attempt | Missing or expired session | Valid session |
| --- | --- | --- |
| `GET /` | Redirect to login | Redirect to market |
| `GET /login` or `/register` | Serve form | Redirect to market |
| `GET /market` | Redirect to login | Serve dashboard |
| Protected API | 401 JSON | Run handler for session owner |
| `/ws/market` | Reject before upgrade | Accept only with matching origin |

**Logout and expiry.** On `POST /api/auth/logout`, delete the current session row, close its sockets, expire the cookie and return 204. Leave other devices signed in. Schedule socket closure at session expiry and reject subsequent requests even if the browser still sends its cookie.

## Preferences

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
| Exchange, supported pairs, intervals and provider limits | [Feasibility review](../tasks/todo.md#feasibility) |
| Password policy, hash parameters and session duration | [Registration](../tasks/todo.md#registration) and [login](../tasks/todo.md#login) |
| Public origin, hosting budget and deployment settings | [Delivery workflow](../tasks/todo.md#delivery-workflow) |

The design assumes a single running instance. Multiple instances would need coordinated logout notifications, subscription ownership and shared rate limits.
