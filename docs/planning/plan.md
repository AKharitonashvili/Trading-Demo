# Trading Demo V1 implementation plan

Build a read-only cryptocurrency dashboard. A visitor registers, signs in, selects a pair and watches a candlestick chart update. Theme and language follow the account across devices. Logout ends access to private pages, requests and live updates.

[Tasks 1 through 3](todo.md#feasibility) established feasibility in a disposable project. See the [recorded results](../research/feasibility.md). V1 starts at task 4. Order execution, balances and the V2–V10 rewrites are outside V1. Keep the browser journeys reusable for those rewrites.

## Architecture

See the [backend diagrams and model specification](../architecture/backend-architecture.md) for module boundaries, PostgreSQL constraints and message flows.

- Write backend, browser, tests and scripts in strict TypeScript. Compile native ES modules with `tsc`. Keep browser sources in `apps/client/src/` and server sources in `apps/server/src/`. Share type-only API contracts through `packages/contracts/types/contracts.d.ts`. Validate external input at runtime.
- Use npm workspaces with one lockfile. Run checks and builds from the root. Each workspace owns its dependencies and tests. The standalone frontend preview is optional.
- One native Node.js process serves a multi-page application, JSON and WebSockets on one origin. A custom router dispatches to controllers, services and parameterized SQL repositories. Use native modules without a framework, ORM or bundler.
- FE owns the complete HTML files under `apps/client/src/pages/` and the browser sources in `apps/client/src/`. Styles live in `apps/client/src/styles/`, compiled modules in `apps/client/dist/js/` and future dictionaries in `apps/client/public/locales/`. BE owns the route policy and asset allowlist. A template's location never grants direct HTTP access.
- Group backend routes, controllers, services, validators and repositories by feature in `apps/server/src/modules/`. Share the router through `core/http/` and keep database connections and migrations in `infrastructure/database/postgres/`.
- PostgreSQL holds three application tables. `users` owns the normalized email and salted scrypt hash. `sessions` holds many expiring token digests per user. `preferences` has at most one row per user. Use a database schema comment for the current migration version and serialize migrations in a transaction.
- The server adapts one exchange to a common data format. The browser consumes only same-origin endpoints. Keep provider credentials, if needed, on the server. Use recorded fixtures for automated tests.
- Start with one Render instance and persistent Neon storage. Keep active sockets and temporary rate counters in memory. Revisit shared rate limits and session revocation before scaling out.

## Authentication attempt limits

Login and registration share one in-memory limiter per server. Each client gets five attempts in a fixed 60-second window starting with its first attempt. Further requests return HTTP 429 with `{"error":{"code":"RATE_LIMITED"}}` and a `Retry-After` header in whole seconds rounded up. Rejected attempts leave the deadline unchanged. Restarting the process clears all counters.

Registration checks the limit after write validation and before password work. Direct connections use the socket address. Only on Render, use the last valid IP at the end of [the forwarded chain](https://render.com/articles/how-render-handles-ddos-attacks) and fall back to the socket if that entry is invalid. Verify the proxy appends the client IP in the hosted environment. An additional proxy hop could group users under one address.

## Proposed contracts

Agree on these boundaries before implementing each pair of BE and FE tasks. The [checklist](todo.md) tracks completion.

| Route | Expected behavior |
| --- | --- |
| `GET /` | Redirect to `/market` with a session or `/login` without one |
| `GET /login`, `GET /register` | Guest HTML or redirect signed-in users to `/market` |
| `GET /market` | Private HTML or redirect guests to `/login` |
| `GET /404`, unknown page | Return the missing page with HTTP 404 |
| `GET /api/health` | Public 200 with `{"status":"ok"}` and `Cache-Control: no-store`. Checks the HTTP server only. |
| Unknown API path | 404 with `{"error":{"code":"NOT_FOUND"}}` |
| Unsupported method on a known API path | 405 with `{"error":{"code":"METHOD_NOT_ALLOWED"}}` and an `Allow` header listing registered methods |
| `POST /api/auth/register` | Email and password create a user, 201 then navigate to login |
| `POST /api/auth/login` | Set session cookie and return 200 with `{id, email}` or 401 `INVALID_CREDENTIALS` |
| `GET /api/auth/me` | Return 200 with `{id, email}` or 401 `UNAUTHORIZED` without an active session |
| `POST /api/auth/logout` | Send JSON `{}` with the session cookie and matching origin. Revoke only that session, expire its cookie and return an empty 204. Inactive sessions return 401 and invalid origins return 403. |
| `GET /api/preferences`, `PATCH /api/preferences` | Read both values or submit a partial update. Return both values |
| `GET /api/market/symbols` | Array of `{id, label}` entries |
| `GET /api/market/candles?symbol=BTC-USD&interval=1m` | Ascending array of `{time, open, high, low, close}` with UTC seconds |
| `/ws/market` | Subscribe with `{type: "subscribe", symbol, interval}`. Receive `{type: "candle", symbol, interval, candle}` or status events |

Only health, registration and login are public API endpoints. Use JSON errors shaped as `{"error":{"code":"INVALID_INPUT"}}` so the browser can translate messages. Verify the configured origin on writes and socket upgrades. Use HttpOnly, SameSite=Lax cookies with Secure over production HTTPS. Render untrusted values as text.

Guest settings use localStorage. Account settings override them while signed in. Start with system theme and English. Offer light, dark and system plus English, Georgian and Russian. Use unprefixed public URLs initially. Add localized canonical URLs and hreflang only if dedicated translations are published at separate URLs.

### Write request errors

Matched POST and PATCH routes check the exact browser origin first, then require uncompressed JSON. Send `application/json` with an optional UTF-8 charset. The body limit is 16,384 bytes including whitespace.

| Status | Error code | Cause |
| --- | --- | --- |
| 403 | `INVALID_ORIGIN` | Missing or mismatched origin |
| 415 | `UNSUPPORTED_MEDIA_TYPE` | Missing or unsupported content type, charset or encoding |
| 413 | `PAYLOAD_TOO_LARGE` | Declared or received body exceeds the limit |
| 400 | `INVALID_JSON` | Empty body, invalid UTF-8 or malformed JSON |
| 500 | `INTERNAL_ERROR` | Unexpected failure before sending a response |

## Delivery order

Use the linked task ranges for dependencies, file estimates, acceptance criteria and verification. Plan one focused session per task, combining small tasks when practical. Revisit estimates after the proof of concept and the first complete account flow.

| Tasks | Phase | Checkpoint |
| --- | --- | --- |
| [1–3](todo.md#feasibility) | Feasibility | Record the deployed health response, a REST candle, a live event and a chart screenshot. Keep only findings when starting V1. |
| [4–6](todo.md#project-setup) | Project setup | From a clean V1 checkout, install dependencies, type-check, build, start the server and check health. Inspect the page shell at mobile width. |
| [7–9](todo.md#routing) | Routing | Visit /login and an unknown URL. Confirm private templates and configuration cannot be downloaded. |
| [10–12](todo.md#persistence) | Persistence | Run migrations twice against a fresh test database and confirm duplicate email enforcement. |
| [13–15](todo.md#request-handling) | Request handling | Submit malformed, oversized and cross-origin requests. Confirm the browser displays a useful error without executing returned text. |
| [16–18](todo.md#registration) | Registration | Register once through the browser, retry the same email and inspect the stored record for a hash. |
| [19–21](todo.md#login) | Login | Log in with a new account and reload /market. Check guest redirects and API responses in a separate browser context. |
| [22–24](todo.md#session-controls) | Session controls | Use the login form, reload and revoke the session through the API. Preview the logout control with fixtures. |
| [25–27](todo.md#account-preferences) | Account preferences | Check the private dashboard, update one setting and confirm a second account keeps its defaults. |
| [28–30](todo.md#display-settings) | Display settings | Switch the system theme, try each language as a guest and verify the signed-in account is restored in another browser. |
| [31–33](todo.md#market-history) | Market history | Select two pairs quickly and verify only the last pair supplies the displayed price and history. |
| [34–36](todo.md#chart-and-stream-access) | Chart and stream access | Compare plotted values with the API and check that only a valid same-origin session can open a socket. |
| [37–39](todo.md#live-prices) | Live prices | Disconnect the provider, reconnect and switch pairs. Verify no duplicate bars or stale prices appear. |
| [40–42](todo.md#public-pages) | Public pages | Inspect source metadata, crawl the sitemap and complete registration through logout with keyboard alone. |
| [43–45](todo.md#regression-coverage) | Regression coverage | Run all automated suites against isolated data with no live exchange dependency. |
| [46–48](todo.md#delivery-workflow) | Delivery workflow | Demonstrate that a failing check prevents merge and rehearse deployment to an isolated environment. |
| [49–50](todo.md#release-validation) | Release validation | Review the deployed smoke report, fresh setup transcript and all task evidence before marking V1 complete. |

## Working in parallel

After task 4, the HTML shell and HTTP listener can proceed independently. After task 24, work on themes and dictionaries can overlap preference storage. History rendering and socket authorization can proceed separately once their prerequisites pass. Coordinate changes to shared templates, routing and locale files. Apply numbered migrations sequentially.

## Risks and decisions

| Risk | Response |
| --- | --- |
| Hosting limits or regional exchange restrictions | Verify REST and streaming from the deployed host. Choose the provider only after task 2. |
| Session ends while a stream is active | Track sockets by session and test revocation and expiry with an open connection. |
| Stale updates after pair changes or reconnects | Scope updates to the current subscription, refresh history and merge by timestamp. |
| Local and production settings diverge | Exercise a clean checkout and verify the deployed routes after each release. |

Use the [credential and session rules](../architecture/backend-architecture.md) for registration and login. Sessions expire after one hour of recorded inactivity or 24 hours total. Only user actions may refresh the idle deadline, at most once every five minutes. Before market integration, confirm the initial pairs and intervals. Before release, confirm the public origin and hosting budget. The example pair and interval above are provisional.

## Definition of done

A task is complete when strict type checks, compilation, its acceptance checks and focused verification pass, existing behavior still works and affected documentation matches the implementation. Record evidence at each checkpoint. V1 is ready after a clean install, green CI, a reviewed deployment and passing production smoke tests.
