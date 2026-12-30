# V1 implementation checklist

[Implementation plan](plan.md) · [Setup guide](../../README.MD)

BE owns server behavior, FE owns HTML, CSS and browser scripts, QA owns browser tests, and Ops owns delivery. Each task stays in one area. S covers 1–2 files and M covers 3–5. Estimates include tests. Paths and npm commands are proposed until scaffolded.

For each task run the named check plus any listed test file using `node --test apps/server/dist/tests/unit/example.test.js` (substitute the compiled path for the listed `.ts` test) for unit and integration tests or `npx playwright test <path>` for browser specs. At each checkpoint run all available suites and lint, start the app from a clean install once available, and review the evidence with the project owner. Once tasks 4–6 land, run `npm run typecheck` and `npm run build` before Node tests. Playwright runs the `.spec.ts` sources directly.

## Feasibility

Probe paths for tasks 1 through 3 refer to the [archived checkout](../../README.MD#archived-proof-of-concept).

### Task 1 · Ops · Deploy a disposable Node probe

Check the proposed Render and Neon setup in an isolated project.

**Depends on** None · **Scope** M · `poc/server.ts`, `poc/package.json`, `docs/research/feasibility.md`

- [x] A native HTTP endpoint runs on the assigned port. [Verified locally](../research/feasibility.md) with PostgreSQL 17.
- [x] A database query succeeds after redeployment. Record costs and limits.
- [x] **Verify** Request the deployed endpoint twice across a restart and inspect the query result.

### Task 2 · BE · Check exchange access

Try Kraken from the target host and evaluate Binance if necessary.

**Depends on** 1 · **Scope** M · `poc/feed.ts`, `poc/feed.test.ts`, `poc/server.ts`, `poc/package.json`, `docs/research/feasibility.md`

- [x] Two pairs return history and live ticks with comparable timestamps on Render. [Hosted comparison passed](../research/feasibility.md#render-results).
- [x] Record pair mapping, rate limits, disconnect behavior and the chosen provider.
- [x] **Verify** Compare a REST candle with a streamed update for the same interval.

### Task 3 · FE · Test Lightweight Charts

Use captured candles in a disposable browser page.

**Depends on** 2 · **Scope** M · `poc/chart.html`, `poc/chart.ts`, `docs/research/feasibility.md`

- [x] History renders in time order.
- [x] An update replaces the last bar and a new interval appends one.
- [x] **Verify** Resize the page and replay both events while counting bars. [Chrome results](../research/feasibility.md#chart-replay).

**Checkpoint after task 3**

- [x] Record the deployed health response, a REST candle, a live event and a chart screenshot. Keep only findings when starting V1.
- [x] Clean install, type checks, lint, formatting, five tests and preview startup passed. Chart replay reviewed.

## Project setup

### Task 4 · BE · Scaffold the TypeScript project

Set up ES modules, TypeScript-aware linting and a strict NodeNext compiler project for server code, scripts and tests.

**Depends on** 1, 2, 3 · **Scope** M · `package.json`, `package-lock.json`, `eslint.config.mjs`, `.gitignore`, `apps/server/tsconfig.json`

- [x] The manifest locks pg, ws, lightweight-charts, TypeScript, the declarations listed in the README, typescript-eslint, ESLint and Playwright via npm.
- [x] Define the README scripts for type checking, builds, development, startup, migrations and tests. Ignore `.env`, `apps/server/dist/` and `apps/client/dist/`.
- [x] **Verify** Clean install from a fresh source copy passed with TypeScript 5.9.3. Verified ignore rules, server build and the unknown-route integration test.

### Task 5 · FE · Scaffold the browser TypeScript project

Configure strict browser ES modules with DOM types and create the first responsive login shell.

**Depends on** 4 · **Scope** M · `apps/client/src/pages/login.html`, `apps/client/src/styles/global.css`, `apps/client/src/styles/components.css`, `apps/client/src/tsconfig.json`, `apps/client/src/main.ts`

- [x] The login shell has landmarks, a heading and a viewport declaration.
- [x] The shell loads `/js/main.js` compiled from `apps/client/src/main.ts`. Focus is visible and content fits at 320px.
- [x] **Verify** Browser compilation passed. Tested keyboard controls in Chrome at 320px and 1180px, plus 200% CSS zoom at 1280px.

### Workspace setup before task 6

- [x] 5.1 Ops. Split dependencies into npm workspaces with one lockfile. Run a root build.
- [x] 5.2 FE. Move the login page, browser code and preview into `apps/client/`. Verify preview access and the theme toggle at 320px and 1180px.
- [x] 5.3 BE. Move the HTTP server and tests into `apps/server/`. Verify the unknown-route test.
- [x] 5.4 Shared. Extract type-only contracts into `packages/contracts/types/` and type-check the workspace.

### Task 6 · BE · Start the HTTP server

Load validated settings and expose public GET /api/health.

**Depends on** 4 · **Scope** M · `apps/server/src/server.ts`, `apps/server/src/config/environment.config.ts`, `apps/server/.env.example`, `apps/server/tests/integration/health.test.ts`, `packages/contracts/types/contracts.d.ts`

- [x] Compiled `apps/server/dist/src/server.js` starts with valid settings and health returns a typed 200 JSON response. Extend shared contracts as endpoints land.
- [x] Invalid settings fail with a named field and no secret values.
- [x] **Verify** Local startup with `PORT=31486` returned HTTP 200. The compiled server rejected an invalid port without echoing its value.

**Checkpoint after task 6**

- [x] A clean source copy passed locked installation, type checks, lint, formatting, build, all eight workspace tests and a live local health request. Chrome verified the login preview at 320px.
- [ ] Review the local checkpoint results with the project owner.

## Routing

### Task 7 · BE · Route HTTP requests

Dispatch by method and pathname using a custom router.

**Depends on** 6 · **Scope** M · `apps/server/src/core/http/http.router.ts`, `apps/server/src/server.ts`, `apps/server/tests/unit/router.test.ts`

- [x] Query strings do not change route matching.
- [x] Unknown API routes return JSON 404 and unsupported methods return 405.
- [x] **Verify** Local HTTP tests confirmed 200 for `GET /api/health?check=1`, 405 with `Allow: GET` for `POST /api/health` and 404 for `GET /api/unknown`.

### Task 8 · FE · Create the missing page

Give visitors a way back to the application.

**Depends on** 5 · **Scope** S · `apps/client/src/pages/404.html`

- [x] The page identifies the missing resource in its title and heading.
- [x] A keyboard-accessible link returns to /.
- [x] **Verify** The local preview served HTML with status 404. Chrome at 320px and 1180px verified theme switching and Tab followed by Enter to return to the login preview at /.

### Task 9 · BE · Serve public pages and assets

Map /login and error views explicitly and restrict static requests to approved assets.

**Depends on** 5, 7, 8 · **Scope** M · `apps/server/src/server.ts`, `apps/server/src/modules/pages/pages.routes.ts`, `apps/server/src/modules/pages/handlers/static-file.handler.ts`, `apps/server/tests/integration/pages.test.ts`

- [x] /login returns complete HTML. /404 and missing pages return HTTP 404.
- [x] Chrome at 320px and 1180px verified Tab and Enter on the return link through the backend.
- [x] Only approved assets load with correct MIME types. CSP limits script sources.
- [x] **Verify** Local HTTP tests loaded CSS and received the missing page for raw template paths and .env.

**Checkpoint after task 9**

- [x] Verified login, unknown pages and blocked template and configuration paths locally.
- [ ] Complete the checkpoint checks above and review results.

## Persistence

### Task 10 · BE · Connect PostgreSQL

Create a shared pg pool with separate test configuration.

**Depends on** 6 · **Scope** M · `apps/server/src/infrastructure/database/postgres/postgres.connection.ts`, `apps/server/tests/integration/database.test.ts`, `apps/server/tests/helpers/db.ts`

- [x] The app can query the configured database and close the pool.
- [x] Tests refuse a missing test URL or the development URL.
- [x] **Verified locally** PostgreSQL 17 returned 1 from the isolated test database. Repeated runs rejected identical URLs and a missing test URL before connecting.

### Task 11 · BE · Run versioned migrations

Use ordered SQL files with transactional execution and PostgreSQL schema version tracking.

**Depends on** 10 · **Scope** S · `apps/server/src/infrastructure/database/postgres/migration.runner.ts`, `apps/server/tests/integration/migrate.test.ts`

- [x] Repeated runs skip applied changes without adding a fourth application table.
- [x] A failed change rolls back without advancing the version.
- [x] **Verified locally** On disposable PostgreSQL 17, the first CLI run applied a sample migration and the second skipped it. A failing second migration left version 1 and zero inserted rows.

### Task 12 · BE · Store user accounts

Create users with unique normalized email and a salted password hash field.

**Depends on** 11 · **Scope** M · `apps/server/src/infrastructure/database/postgres/migrations/001_users.sql`, `apps/server/src/modules/auth/repositories/users.repository.ts`, `apps/server/tests/integration/users.test.ts`

- [x] Concurrent inserts for one normalized email produce one user.
- [x] Parameterized repository methods keep password data out of public records.
- [x] **Verified locally** Two concurrent case variants returned one conflict and one user with only `id` and `email`.

**Checkpoint after task 12**

- [x] Run migrations twice against a fresh test database and confirm duplicate email enforcement.
- [x] **Verified locally** Disposable PostgreSQL 17 applied `001_users.sql` once, skipped the repeat run and stored one row for two concurrent attempts.

## Request handling

### Task 13 · BE · Validate write requests

Apply shared JSON parsing, input limits and CSRF checks to writes.

**Depends on** 7 · **Scope** M · `apps/server/src/middleware/body.middleware.ts`, `apps/server/src/middleware/origin.middleware.ts`, `apps/server/src/core/http/http.errors.ts`, `apps/server/tests/unit/request.test.ts`

- [x] Malformed, oversized and unsupported payloads yield 400, 413 and 415.
- [x] Missing or foreign origins fail with 403. Errors use stable codes.
- [x] **Verified locally** HTTP tests accepted matching origins and exactly 16 KiB. They rejected foreign origins and one byte over the limit with both fixed-length and chunked bodies.

### Task 14 · FE · Create the browser API client

Centralize same-origin JSON requests and error handling.

**Depends on** 5, 13 · **Scope** S · `apps/client/src/api.ts`, `apps/client/tests/unit/api.test.ts`

- [x] Writes send JSON with browser-managed cookies.
- [x] Network errors and invalid responses become safe display messages.
- [x] **Verified locally** Stubbed success, offline and malformed responses. Chrome also verified the compiled module with temporary routes, an HttpOnly test cookie, empty 204, 404, invalid JSON and offline mode.

### Tasks 14.1–14.5 · Ops · Early V1 delivery

Keep manual PR review and let Render deploy passing revisions of `main` after the first Blueprint setup. Follow [the release guide](../deployment.md). Tasks 46–49 still cover browser journeys, release verification and rollback rehearsal.

- [x] **14.1** The [PostgreSQL CI run](https://github.com/AKharitonashvili/Trading-Demo/actions/runs/50838430578) passed on GitHub. The local rehearsal ran all 40 tests without skips.
- [ ] **14.2** Import [the main ruleset](../main-protection.md) and confirm a failing check blocks merge.
- [x] **14.3** Verified the Render host, port and public origin locally. Local startup keeps its loopback default.
- [ ] **14.4** Activate the [Blueprint](../../render.yaml) with a dedicated Neon URL and confirm a passing merge triggers a single deployment. Local startup tests passed on first migration and restart. A failing migration stopped startup.
- [x] **14.5** Render reported V1 live. Public `/api/health` returned HTTP 200 with `{"status":"ok"}` and `/` redirected to `/login` (HTTP 200).

### Task 15 · BE · Limit authentication attempts

Bound repeated login and registration requests per client.

**Depends on** 13 · **Scope** S · `apps/server/src/middleware/rate-limit.middleware.ts`, `apps/server/tests/unit/rate-limit.test.ts`

- [x] Temporary login and registration handlers shared five attempts per minute and returned 429 with `Retry-After`.
- [x] Counters expire and unrelated clients retain access.
- [x] **Verified locally** A controlled clock confirmed retry rounding and separate client windows at and beyond expiry.

**Checkpoint after task 15**

- [x] A temporary Chrome page using the compiled API client displayed local messages for malformed JSON, oversized bodies and foreign origins. An HTML error code produced a generic message.
- [x] Reviewed the browser results and local HTTP tests. Production authentication routes are still pending.

## Registration

### Task 16 · BE · Validate account credentials

Define email normalization and password rules with asynchronous node:crypto scrypt.

**Depends on** 12 · **Scope** M · `apps/server/src/modules/auth/validators/account.validator.ts`, `apps/server/src/modules/auth/services/password.service.ts`, `apps/server/tests/unit/password.test.ts`

- [x] Invalid email and out-of-policy passwords are rejected consistently.
- [x] Equal passwords yield distinct salted hashes and only the right password verifies.
- [x] **Verified locally** Tested 8, 9, 15 and 16 code points, whitespace rejection, distinct salts, exact password matching, rejection of out-of-policy passwords and malformed stored records.

### Task 17 · BE · Register an account

Mount /register and POST /api/auth/register with the shared write protections.

**Depends on** 9, 12, 15, 16 · **Scope** M · `apps/server/src/modules/pages/pages.routes.ts`, `apps/server/src/modules/auth/auth.routes.ts`, `apps/server/src/modules/auth/controllers/register.controller.ts`, `apps/server/tests/integration/register.test.ts`

- [x] Valid input creates one account, returns 201 and starts no session.
- [x] Invalid input returns 400 and duplicate email returns 409 without leaking hashes.
- [x] **Verified locally** Concurrent case variants produced one 201 and one 409. PostgreSQL held one account with a verifiable hash. The page and browser assets follow in Task 18.

### Task 18 · FE · Build the registration form

Present labeled email and password inputs and the agreed validation rules.

**Depends on** 14, 17 · **Scope** M · `apps/client/src/pages/register.html`, `apps/client/src/register.ts`, `apps/client/src/styles/components.css`

- [x] Successful submission navigates to /login.
- [x] Validation and conflict messages use an alert region. Pending submissions cannot be repeated.
- [x] **Verified locally** Chrome accepted keyboard signup, blocked a short password before submission and focused the email field on conflict.

**Checkpoint after task 18**

- [x] Registered in Chrome against temporary PostgreSQL, verified the stored hash and retried with a case variant.
- [x] Reviewed the local registration journey. The server issued no session cookie.

### Task 18.1 · BE · Log HTTP requests

- [x] Return a server-generated request ID and log one JSON event with timing, route, status, outcome and severity.
- [x] Exclude query strings, unmatched URL text, headers, bodies and exception details.
- [x] **Verified locally** HTTP tests covered pages, API responses, 400, 404, 405, 500 and a connection interrupted before headers.

## Login

### Task 19 · BE · Persist expiring sessions

Store token digests with user IDs and expiry in sessions.

**Depends on** 12 · **Scope** M · `apps/server/src/infrastructure/database/postgres/migrations/002_sessions.sql`, `apps/server/src/modules/auth/repositories/sessions.repository.ts`, `apps/server/src/modules/auth/services/session.service.ts`, `apps/server/tests/integration/sessions.test.ts`

- [x] Random tokens identify only their own account and raw tokens stay out of PostgreSQL.
- [x] Expired or revoked records fail lookup.
- [x] **Verified locally** PostgreSQL 17 preserved an existing account during upgrade. Two accounts and three sessions verified device isolation, revocation, account deletion and the exact one-hour boundary with a controlled clock.

### Task 19.1 · BE · Hybrid session expiration

- [x] Passive checks preserve the deadline. Explicit user activity refreshes the idle window at most once every five minutes, up to 24 hours from creation.
- [x] **Verified locally** PostgreSQL 17 tests covered concurrent refresh, device isolation, expired and revoked tokens, the one-hour idle deadline and the 24-hour cap.

### Task 20 · BE · Authenticate login requests

Implement POST /api/auth/login and protected GET /api/auth/me.

**Depends on** 15, 16, 17, 19 · **Scope** M · `apps/server/src/modules/auth/auth.routes.ts`, `apps/server/src/modules/auth/controllers/login.controller.ts`, `apps/server/src/middleware/session.middleware.ts`, `apps/server/tests/integration/login.test.ts`

- [x] Valid login sets an HttpOnly SameSite cookie with Secure in production. Reload preserves identity.
- [x] Bad credentials return a generic 401. Missing or expired sessions fail /me.
- [x] **Verified locally** Chrome preserved identity across reload. PostgreSQL 17 integration tests covered cookie replay before and at idle expiry, revocation and the production cookie header.

### Task 21 · BE · Enforce page access

Resolve / by session and protect /market plus all private API handlers.

**Depends on** 9, 20 · **Scope** M · `apps/server/src/modules/pages/pages.routes.ts`, `apps/server/src/middleware/authorize.middleware.ts`, `apps/server/src/core/http/http.router.ts`, `apps/server/tests/integration/guards.test.ts`

- [x] Guests reach /login and signed-in users leave guest pages for /market.
- [x] Private APIs return 401 without redirects. Private HTML uses no-store and has no static route.
- [x] **Verified locally** Tested each route with active, missing, malformed, duplicate, expired and revoked cookies. The server returns a temporary market heading.

**Checkpoint after task 21**

- [x] **Verified locally** Chrome retained access on reload after API login. A separate guest context reached /login and received 401 from /api/auth/me.
- [ ] Complete the checkpoint checks above and review results.

## Session controls

### Task 22 · FE · Build the login form

Submit credentials and link visitors to registration.

**Depends on** 14, 18, 21 · **Scope** S · `apps/client/src/pages/login.html`, `apps/client/src/login.ts`

- [x] Valid login navigates to /market.
- [x] Invalid credentials and throttling show accessible feedback and permit retry.
- [x] **Verified locally** Chrome showed the wrong-password alert and a simulated 429, then signed in without a form reload. The session survived a market page refresh.

### Task 23 · BE · Invalidate logout sessions

Handle protected POST /api/auth/logout with origin checks.

**Depends on** 20, 21 · **Scope** M · `apps/server/src/modules/auth/auth.routes.ts`, `apps/server/src/modules/auth/controllers/logout.controller.ts`, `apps/server/tests/integration/logout.test.ts`

- [x] Success revokes the current session, expires the cookie and returns 204.
- [x] Reusing the cookie fails while a separate session remains valid.
- [x] **Verified locally** PostgreSQL tests covered replay, expiry and foreign origins. Chrome removed the first cookie and returned 401 from /me while a second context retained access.

### Task 24 · FE · Add market navigation and logout

Build the private dashboard shell with account controls.

**Depends on** 14, 22, 23 · **Scope** M · `apps/client/src/pages/market.html`, `apps/client/src/account.ts`, `apps/client/src/styles/components.css`

- [x] The shell displays the current account safely and provides keyboard logout.
- [x] Logout or a 401 returns to /login. Network failure offers retry.
- [x] **Verify** Preview with mocked /me and logout responses. Check success, 401 and network failure.

**Checkpoint after task 24**

- [x] Use the login form, reload and revoke the session through the API. Preview the logout control with fixtures.
- [x] Complete the checkpoint checks above and review results.

Verified locally in Chrome with disposable PostgreSQL for the API and separate preview fixtures for the dashboard. Task 25 connects the two.

## Account preferences

### Task 25 · BE · Mount the market view

Replace the temporary response with the protected dashboard template.

**Depends on** 21, 24 · **Scope** S · `apps/server/src/modules/pages/pages.routes.ts`, `apps/server/tests/integration/guards.test.ts`

- [x] Authenticated requests receive the complete page with noindex.
- [x] Anonymous access to the route and direct file access remain blocked.
- [x] **Verified locally** The guard suite passed. In Chrome with disposable PostgreSQL, registration and login opened the dashboard, the email persisted on refresh, and keyboard sign-out returned 204. Revisiting `/market` redirected to `/login`.

### Task 26 · BE · Store preference defaults

Create preferences keyed by user ID with database checks.

**Depends on** 12, 19 · **Scope** M · `apps/server/src/infrastructure/database/postgres/migrations/003_preferences.sql`, `apps/server/src/modules/preferences/repositories/preferences.repository.ts`, `apps/server/tests/integration/preferences-db.test.ts`

- [x] Only light, dark, system and en, ka, ru are accepted in their respective columns.
- [x] An account without a row reads system and en. Updates are scoped to its ID.
- [x] **Verified locally** PostgreSQL rejected unsupported values in direct SQL. Two accounts kept independent settings, concurrent theme and language changes both persisted, and deleting one account removed only its preferences.

### Task 27 · BE · Expose preference settings

Implement protected GET and PATCH /api/preferences.

**Depends on** 13, 21, 26 · **Scope** M · `apps/server/src/modules/preferences/preferences.routes.ts`, `apps/server/src/modules/preferences/controllers/preferences.controller.ts`, `apps/server/tests/integration/preferences.test.ts`

- [x] Partial updates preserve the omitted setting and return the resulting pair.
- [x] Unknown fields and invalid values fail with 400. Guests receive 401.
- [x] **Verified locally** Updating the theme preserved the saved language and left a second account unchanged.

**Checkpoint after task 27**

- [x] Check the private dashboard, update one setting and confirm a second account keeps its defaults.
- [x] Verified in two Chrome sessions using local PostgreSQL. The API returned the saved preferences after reload and rejected reads after logout.

## Display settings

### Task 28 · FE · Implement theme selection

Support light, dark and system modes across all pages through a shared control.

**Depends on** 24 · **Scope** M · `apps/client/src/styles/components.css`, `apps/client/src/theme.ts`, `apps/client/src/config/theme.config.ts`, `apps/client/src/main.ts`, `apps/client/tests/unit/theme.test.ts`

- [x] System mode responds to OS changes and explicit choices override it.
- [x] Guest selection survives refresh in localStorage.
- [x] **Verified locally** Chrome followed both emulated OS themes and retained guest overrides after reloading /, /login, /register and /404. Market preview changes left guest storage intact.

### Task 29 · FE · Translate the interface

Load English, Georgian and Russian dictionaries for labels, messages and controls.

**Depends on** 24 · **Scope** M · `apps/client/src/locales/{en,ka,ru}.json`, `apps/client/src/config/languages.config.ts`, `apps/client/src/language.ts`, `apps/client/src/i18n.ts`, `apps/client/tests/unit/i18n.test.ts`

- [x] Switching languages updates document language and visible text, including errors.
- [x] Guest language persists and missing keys fall back to English.
- [x] Verified in local Chrome that a saved guest language loads only its own JSON. A failed dictionary falls back to English without replacing the preference. The latest language selection wins when downloads finish out of order.
- [x] **Verified locally** Dictionary keys matched in unit tests. Chrome translated registration validation and a simulated login error in place, retained input and restored guest language on reload.

### Task 30 · FE · Restore account settings

Wire shared controls into each page and synchronize account choices via the API.

**Depends on** 25, 27, 28, 29 · **Scope** M · `apps/client/src/settings.ts`, `apps/client/src/pages/login.html`, `apps/client/src/pages/register.html`, `apps/client/src/pages/market.html`, `apps/client/src/pages/404.html`

- [x] Login restores server values over guest choices and logout restores guest settings.
- [x] Failed saves are visible. Browser storage contains guest preferences only.
- [x] **Verified locally** Two accounts kept separate settings in Chrome. A simulated HTTP 503 on PATCH showed a retry control. Retrying persisted the change through reload.

**Checkpoint after task 30**

- [x] Switched the emulated system theme and tried all three guest languages. A separate Chrome instance restored the first account’s language and theme from local PostgreSQL.
- [x] Reviewed the local checkpoint results. Guest storage was unchanged by account edits.

## Market history

### Task 31 · BE · List trading pairs

Normalize provider symbols for GET /api/market/symbols.

**Depends on** 2, 21 · **Scope** M · `apps/server/src/infrastructure/exchanges/exchange.adapter.ts`, `apps/server/src/modules/market/market.routes.ts`, `apps/server/tests/integration/symbols.test.ts`

- [x] Authenticated users receive supported IDs and display labels.
- [x] Guests receive 401 and upstream failure returns a controlled error.
- [x] **Verified locally** Route tests replayed captured Kraken fields and a stalled request. A temporary PostgreSQL account received BTC/USD and ETH/USD from live Kraken. Requests before login and after logout returned 401.

### Task 32 · BE · Fetch historical candles

Serve GET /api/market/candles for an allowed symbol and interval.

**Depends on** 31 · **Scope** M · `apps/server/src/modules/market/services/candles.service.ts`, `apps/server/src/modules/market/market.routes.ts`, `apps/server/tests/integration/candles.test.ts`

- [ ] Bars are sorted, unique and expressed in UTC seconds with numeric OHLC.
- [ ] Invalid parameters return 400 before provider access and guests receive 401.
- [ ] **Verify** Replay unsorted duplicates and inspect the normalized response.

### Task 33 · FE · Select a trading pair

Populate a selector and display the latest close from history.

**Depends on** 25, 30, 31, 32 · **Scope** M · `apps/client/src/pages/market.html`, `apps/client/src/market.ts`, `apps/client/public/locales/en.json`, `apps/client/public/locales/ka.json`, `apps/client/public/locales/ru.json`

- [ ] Changing pairs cancels or ignores stale requests.
- [ ] Empty, loading and failure states offer meaningful feedback in each language.
- [ ] **Verify** Throttle requests, switch pairs and retry a failed fetch.

**Checkpoint after task 33**

- [ ] Select two pairs quickly and verify only the last pair supplies the displayed price and history.
- [ ] Complete the checkpoint checks above and review results.

## Chart and stream access

### Task 34 · BE · Serve chart assets

Map the pinned browser distribution to a single same-origin asset URL.

**Depends on** 4, 9 · **Scope** S · `apps/server/src/modules/pages/handlers/static-file.handler.ts`, `apps/server/tests/integration/assets.test.ts`

- [ ] The chart library loads under the existing CSP.
- [ ] Arbitrary dependency files remain inaccessible.
- [ ] **Verify** Request the mapped file and an unmapped package file.

### Task 35 · FE · Render candlestick history

Render the selected history with Lightweight Charts and retain an accessible price summary.

**Depends on** 3, 33, 34 · **Scope** M · `apps/client/src/chart.ts`, `apps/client/src/market.ts`, `apps/client/src/pages/market.html`, `apps/client/src/styles/components.css`

- [ ] Pair changes replace the entire series and resizing preserves readability.
- [ ] A known candle matches the API and chart attribution is visible.
- [ ] **Verify** Compare first and last bars against a fixture at phone and desktop widths.

### Task 36 · BE · Authorize WebSocket upgrades

Protect /ws/market independently of HTTP routes.

**Depends on** 21, 23, 25 · **Scope** M · `apps/server/src/server.ts`, `apps/server/src/core/http/websocket.upgrade.ts`, `apps/server/src/modules/auth/services/session.service.ts`, `apps/server/tests/integration/upgrade.test.ts`

- [ ] Only a matching origin and valid session allow an upgrade.
- [ ] Expiry and logout close associated connections.
- [ ] **Verify** Test guest, foreign-origin and valid upgrades, then revoke an active session.

**Checkpoint after task 36**

- [ ] Compare plotted values with the API and check that only a valid same-origin session can open a socket.
- [ ] Complete the checkpoint checks above and review results.

## Live prices

### Task 37 · BE · Relay live candles

Translate provider messages into scoped candle subscriptions.

**Depends on** 31, 32, 36 · **Scope** M · `apps/server/src/modules/market/market.socket.ts`, `apps/server/src/modules/market/services/feed.service.ts`, `apps/server/src/core/http/websocket.upgrade.ts`, `apps/server/tests/integration/feed.test.ts`

- [ ] Only supported pairs stream to their subscribers. Last unsubscribe releases resources.
- [ ] Feed interruption signals stale data and retries with bounded backoff.
- [ ] **Verify** Use a fake upstream with two clients and force disconnects.

### Task 38 · FE · Show connection status

Open a same-origin socket and manage subscription changes.

**Depends on** 33, 37 · **Scope** M · `apps/client/src/websocket.ts`, `apps/client/src/market.ts`, `apps/client/public/locales/en.json`, `apps/client/public/locales/ka.json`, `apps/client/public/locales/ru.json`

- [ ] Connecting, live, stale and offline states are announced in all languages.
- [ ] Reconnect restores one current subscription. Session loss returns to login.
- [ ] **Verify** Toggle offline mode and change pairs during reconnect.

### Task 39 · FE · Update the live chart

Merge incoming candles into history and refresh the price.

**Depends on** 35, 38 · **Scope** M · `apps/client/src/chart.ts`, `apps/client/src/market.ts`, `apps/client/tests/unit/chart.test.ts`

- [ ] Matching timestamps replace the last bar and later ones append. Old pairs are ignored.
- [ ] Reconnect refetches missing history before buffered updates resume.
- [ ] **Verify** Replay a duplicate, a delayed event and a gap against a known series.

**Checkpoint after task 39**

- [ ] Disconnect the provider, reconnect and switch pairs. Verify no duplicate bars or stale prices appear.
- [ ] Complete the checkpoint checks above and review results.

## Public pages

### Task 40 · FE · Add page metadata

Give public pages distinct titles, descriptions, canonical links and Open Graph tags.

**Depends on** 30, 35 · **Scope** M · `apps/client/src/pages/login.html`, `apps/client/src/pages/register.html`, `apps/client/src/pages/market.html`, `apps/client/src/pages/404.html`

- [ ] Public metadata is present before JavaScript executes.
- [ ] Market and missing pages have appropriate titles and noindex.
- [ ] **Verify** Inspect each HTML source and confirm public URLs use the configured origin after task 41.

### Task 41 · BE · Publish crawler routes

Resolve trusted origin placeholders and serve robots.txt and sitemap.xml.

**Depends on** 9, 40 · **Scope** M · `apps/server/src/modules/pages/pages.routes.ts`, `apps/server/src/modules/pages/seo.routes.ts`, `apps/server/tests/integration/seo.test.ts`

- [ ] Only canonical login and registration URLs appear in the sitemap.
- [ ] Crawler files use correct content types and missing pages retain 404.
- [ ] **Verify** Fetch both files and request every listed URL without a cookie.

### Task 42 · FE · Audit accessibility and layout

Fix focus, contrast and small-screen issues across the main flows.

**Depends on** 39, 40 · **Scope** M · `apps/client/src/styles/global.css`, `apps/client/src/styles/themes.css`, `apps/client/src/styles/components.css`, `docs/accessibility.md`

- [ ] Keyboard navigation reaches every action without traps or hidden focus.
- [ ] At 320px and 200% zoom, translations fit and chart information has a text equivalent.
- [ ] **Verify** Run Lighthouse and manually test keyboard navigation in both color schemes.

**Checkpoint after task 42**

- [ ] Inspect source metadata, crawl the sitemap and complete registration through logout with keyboard alone.
- [ ] Complete the checkpoint checks above and review results.

## Regression coverage

### Task 43 · BE · Test access boundaries

Add regression coverage for protected routes and invalid inputs.

**Depends on** 27, 37, 41 · **Scope** M · `apps/server/tests/integration/access.test.ts`, `apps/server/tests/integration/requests.test.ts`, `apps/server/tests/helpers/feed.ts`

- [ ] Every private endpoint rejects missing and expired sessions. Write requests enforce origin checks.
- [ ] Tests cover body limits, throttling, CSP and direct private file requests.
- [ ] **Verify** Run `npm run test:integration` with a fresh test database and fixture feed.

### Task 44 · QA · Automate the account journey

Configure Playwright for isolated browser tests of the account flow.

**Depends on** 30, 42, 43 · **Scope** M · `playwright.config.ts`, `tests/e2e/account.spec.ts`, `tests/e2e/setup.ts`

- [ ] Registration, login, refresh, preferences and logout pass with unique accounts.
- [ ] Guest redirects, validation errors and safe text rendering are asserted.
- [ ] **Verify** Run `npm run test:e2e` twice without manual data cleanup.

### Task 45 · QA · Automate the market journey

Exercise the chart through browser-visible behavior using a deterministic feed.

**Depends on** 39, 44 · **Scope** S · `tests/e2e/market.spec.ts`, `tests/e2e/fixtures.ts`

- [ ] Pair changes, live price, offline recovery and expiry are covered.
- [ ] Checks run at desktop and phone widths without real exchange access.
- [ ] **Verify** Run `npx playwright test tests/e2e/market.spec.ts` and inspect the reconnect assertions.

**Checkpoint after task 45**

- [ ] Run all automated suites against isolated data with no live exchange dependency.
- [ ] Complete the checkpoint checks above and review results.

## Delivery workflow

### Task 46 · Ops · Run pull request checks

Configure GitHub Actions with PostgreSQL and browser dependencies.

**Depends on** 43, 44, 45 · **Scope** S · `.github/workflows/ci.yml`

- [ ] Run `npm ci`, lint, strict type checks, compilation, test migrations, unit, integration and browser suites in order.
- [ ] A failing suite fails the workflow and exposes useful diagnostics without secrets.
- [ ] **Verify** Inspect a failing test branch and a passing rerun.

### Task 47 · Ops · Set up repository workflow

Document feature branches, PR review and the GitHub Projects board.

**Depends on** 46 · **Scope** M · `.github/pull_request_template.md`, `.github/ISSUE_TEMPLATE/feature.md`, `docs/contributing.md`

- [ ] Required checks protect main and templates capture verification evidence.
- [ ] Board columns reflect progress and link back to task IDs here.
- [ ] **Verify** Inspect a sample PR, required checks and project card.

### Task 48 · Ops · Deploy approved changes

Trigger one Render deployment per green main revision using Neon for persistent data.

**Depends on** 1, 46, 47 · **Scope** S · `.github/workflows/cd.yml`, `docs/deployment.md`

- [ ] Build with development dependencies available and launch compiled server code via `npm start`. Production settings are injected securely and migrations complete before traffic switches.
- [ ] Failed migrations halt rollout. The runbook identifies the prior working revision.
- [ ] **Verify** Rehearse a successful release and a failed migration in staging.

**Checkpoint after task 48**

- [ ] Demonstrate that a failing check prevents merge and rehearse deployment to an isolated environment.
- [ ] Complete the checkpoint checks above and review results.

## Release validation

### Task 49 · Ops · Smoke test the release

Run bounded post-deployment checks against the deployed revision.

**Depends on** 48 · **Scope** M · `scripts/smoke.ts`, `.github/workflows/cd.yml`, `docs/deployment.md`

- [ ] Health, login and registration respond successfully. Anonymous market redirects and unknown pages return 404.
- [ ] A failed smoke check fails the release job and points to recovery steps.
- [ ] **Verify** Run against staging with one deliberately incorrect expected response, then check production after release.

### Task 50 · Docs · Verify setup from scratch

Reconcile the README with the actual scripts, prerequisites and selected exchange.

**Depends on** 45, 48 · **Scope** S · `README.MD`, `apps/server/.env.example`

- [ ] A clean checkout reaches the login page using only the documented instructions.
- [ ] Type checking, compilation, database setup and all three test commands work. Remove the planning notice once verified.
- [ ] **Verify** Follow README.MD in a fresh directory and record versions and results.

**Checkpoint after task 50**

- [ ] Review the deployed smoke report, fresh setup transcript and all task evidence before marking V1 complete.
- [ ] Complete the checkpoint checks above and review results.
