# Trading Demo

A learning project for building a read-only cryptocurrency dashboard with TypeScript, native Node.js and PostgreSQL. Both frontend and backend use strict TypeScript without frameworks. V1 covers account registration, session login, live candlesticks and saved language and theme settings.

**Current status** · Registration, login and session lookup work through the API with PostgreSQL. The browser sign-in form is disabled until Task 22.

## Run locally

Use Node.js 24.13.1 or later in the 24.x line with npm. In PowerShell at the repository root, run the following. The public pages work without a database. To enable PostgreSQL, follow the [database setup](#database-setup).

```powershell
npm ci
npm run dev
```

- Open [the application](http://127.0.0.1:3000/). Guests go to `/login`. Signed-in users go to `/market`, which currently shows a placeholder heading.
- Open [a missing page](http://127.0.0.1:3000/unknown). Tab to **Back to home** and press Enter to return to login. Missing pages and `/404` return HTTP 404.
- Open [GET /api/health](http://127.0.0.1:3000/api/health) to check the API. Unknown API paths return JSON errors.
- Stop the server with Ctrl+C. For a standalone frontend preview on port 4174, run `npm run preview` separately.

## Check the backend

With the server running, open a second PowerShell terminal and run the following.

```powershell
Invoke-RestMethod http://127.0.0.1:3000/api/health
```

Expect HTTP 200 with `{"status":"ok"}`. This public endpoint confirms that Node can respond to requests. It makes no database or exchange calls.

The [router](apps/server/src/core/http/http.router.ts) matches the exact path and HTTP method. Try these requests in PowerShell while the server is running.

```powershell
curl.exe -i "http://127.0.0.1:3000/api/health?check=1"
curl.exe -i -X POST http://127.0.0.1:3000/api/health
curl.exe -i http://127.0.0.1:3000/api/unknown
```

The query still returns 200. The POST returns 405 with `Allow: GET`. The unknown path returns 404.

### Request logs

Run the commands above and match the `X-Request-Id` response header to `requestId` in the server terminal. Each HTTP request reaching the router produces one JSON line on standard output with a UTC timestamp, level, method, registered path, status, duration in milliseconds and outcome. The health request logs `/api/health` without the query. Unknown paths appear as `unmatched`. Headers, bodies and exception details are excluded.

Successful responses and redirects use `INFO`, client errors and interrupted connections use `WARN`, and server errors use `ERROR`. An interrupted response keeps its sent status or reports `null` if headers never went out. Completion means Node finished writing the response. It cannot confirm delivery to the browser.

The server listens on `127.0.0.1` and defaults to port `3000`. To change it, copy the example once from the repository root.

```powershell
if (!(Test-Path apps/server/.env)) { Copy-Item apps/server/.env.example apps/server/.env }
```

Edit `PORT` in `apps/server/.env`, restart the server and use the new port in the URL. Choose a decimal integer from 1 to 65535. A blank or invalid value stops startup. An existing shell variable takes precedence over the file.

On a Render web service, Render supplies `PORT` and `RENDER_EXTERNAL_URL`. The server then listens on `0.0.0.0` and accepts the public Render URL as its browser origin. Set `APP_ORIGIN` to override it for a custom domain. Leave `RENDER_EXTERNAL_URL` unset locally to keep the listener on loopback.

### Write requests

The server expects the browser's `Origin` header to match `APP_ORIGIN`. By default it uses `http://127.0.0.1` with the configured port. If you open the app at `http://localhost:3000`, set `APP_ORIGIN=http://localhost:3000` and restart. For deployment, use the public HTTPS origin without a path.

Registered POST and PATCH routes require UTF-8 JSON with `Content-Type: application/json` and a maximum body of 16 KiB. Run `npm run build` followed by `npm run test:integration` to check request validation and registration with the [test database](#database-setup).

### Account registration

Set the development `DATABASE_URL`, run `npm run build`, then `npm run migrate` and `npm start`. Send `POST /api/auth/register` with the matching origin and a JSON object containing `email` and `password`. Use a password of 9–15 characters without whitespace.

Open [Create account](http://127.0.0.1:3000/register) on the full server. Submit a new test address and password. Expect an account confirmation on the login page. Retry with the same address to see the conflict message. The standalone preview serves the form without an API.

Success returns an empty 201 without a session. Invalid credentials return 400 (`INVALID_INPUT`), duplicate addresses return 409 (`EMAIL_IN_USE`) and a missing database configuration returns 503 (`SERVICE_UNAVAILABLE`). Five attempts per client are allowed in 60 seconds. Further attempts return 429 (`RATE_LIMITED`) with `Retry-After`.

### Browser API client

The [API client](apps/client/src/api.ts) provides `api.get(path)`, `api.post(path, body)` and `api.patch(path, body)` for same-origin `/api/` paths. The browser manages cookies. A POST without a body sends `{}`.

Check `result.ok` before using a response. On success, validate `result.data` against the endpoint's expected fields. Empty 201 and 204 responses return `null`. On failure, use `result.code` for translation or display `result.message` as text. Status zero means no HTTP response was available.

Run `npm run build` and `npm test --workspace apps/client` to check the client without a database. The [registration form](apps/client/src/register.ts) uses the API client and renders local messages as text.

## Where files belong

| Workspace | Source | Generated output |
| --- | --- | --- |
| `apps/client/` | `src/pages/` for HTML, `src/styles/` for CSS, `src/main.ts` for browser code. Preview tools and tests live in `scripts/` and `tests/`. | `apps/client/dist/js/` for browser modules, `apps/client/dist/scripts/` and `apps/client/dist/tests/` for Node |
| `apps/server/` | [server.ts](apps/server/src/server.ts) starts the process. [app.ts](apps/server/src/app.ts) connects the router, middleware and features. See [backend ownership](docs/architecture/backend-architecture.md#backend-ownership). | `apps/server/dist/` |
| `packages/contracts/` | [Public API types](packages/contracts/types/contracts.d.ts) imported with `import type` from `@trading-demo/shared` | Declarations only |

### Where types belong

| Used by | Location | Example |
| --- | --- | --- |
| One feature or module | Its own `models/` folder | [Auth sessions](apps/server/src/modules/auth/models/session.model.ts) |
| Multiple features in one app | That app's `src/shared/models/` | [Server router](apps/server/src/shared/models/router.model.ts), [browser API results](apps/client/src/shared/models/api.model.ts) |
| Browser and server | [Public contracts](packages/contracts/types/) grouped by feature and exported through `@trading-demo/shared` | [Public user](packages/contracts/types/auth.model.d.ts) |

Group related declarations in a named model file. Keep credentials, database rows and session internals inside the server. Import types with `import type`.

Custom ESLint rules live in [tooling/eslint](tooling/eslint/). The root ESLint configuration loads them for the client.

One root lockfile pins all three npm workspaces. Run commands from the root. Keep credentials in the server workspace. Register public files individually in [the page routes](apps/server/src/modules/pages/pages.routes.ts).

## Development commands

| Command | Purpose |
| --- | --- |
| `npm run dev --workspace apps/client` or `npm run preview` | Build and preview the login, registration and 404 pages |
| `npm run dev --workspace apps/server` | Rebuild and start the server using the existing client build |
| `npm run build` | Compile the frontend, preview tools, backend and tests |
| `npm run migrate` | Apply pending SQL files to the database in `DATABASE_URL` after building |
| `npm start` | Start the application after `npm run build` |
| `npm run check` | Check workspace types, ESLint and Prettier |
| `npm run lint:css` | Check CSS with ESLint, including component rules in the client |
| `npm test` | Run all compiled workspace tests after building |
| `npm run test:unit` | Run compiled server unit tests |
| `npm test --workspace apps/client` | Check preview assets and access restrictions after building |
| `npm run test:integration` | Run compiled server integration tests |
| `npm run lint:fix` and `npm run format` | Apply lint fixes and formatting |

Refresh after HTML or CSS edits. For browser TypeScript, run `npm run build:client -- --watch` in a second terminal and refresh after compilation. For backend TypeScript use `npm run build:watch`. Node restarts when loaded server modules change.

The root install activates Husky. Before committing, lint-staged checks staged scripts with ESLint and staged scripts, JSON, HTML, CSS and YAML with Prettier. Commit messages must follow Conventional Commits. GitHub Actions runs one root install, checks, builds and runs both workspace suites.

### Continuous integration

[Code quality](.github/workflows/quality.yml) runs on pull requests and pushes to `main`. The `check` job starts a disposable PostgreSQL 17 service on the GitHub runner's loopback interface. It builds the app, applies migrations to `trading_demo_test` and runs all workspace tests. The two database URLs belong to the runner. This workflow needs no Neon credentials.

## Writing styles

Leave one blank line between neighboring CSS blocks, including inside media queries. Run `npm run lint:css -- --fix` to insert missing lines. VS Code also runs ESLint fixes on explicit save with the ESLint extension enabled.

Start with [existing components](apps/client/src/styles/components.css) such as `.button`, `.text-field` and `.field-label`. Use shallow class selectors and reserve IDs for scripting and accessibility. Reuse [shared CSS variables](apps/client/src/styles/global.css) for colors, spacing, radii and motion. For example, use `padding: var(--space-3) var(--space-4)`. Zero and `auto` can stay literal.

Use relative font sizes and put optional transitions inside `@media (prefers-reduced-motion: no-preference)`. ESLint checks CSS in the editor, staged files and CI. Prettier handles formatting. After building, `npm test --workspace apps/client` also checks the login styles together so unresolved variables across files are caught.

## Archived proof of concept

The [feasibility report](docs/research/feasibility.md) preserves the results from tasks 1 through 3. To recover the probe in a separate checkout, run the following from the repository root.

```powershell
git worktree add --detach ../Trading-Demo-probe 4841bee3eac0263c7aff693d83d1ae07db9f77a8
npm ci --prefix ../Trading-Demo-probe/poc
npm test --prefix ../Trading-Demo-probe/poc
```

The [original instructions](https://github.com/AKharitonashvili/Trading-Demo/blob/4841bee3eac0263c7aff693d83d1ae07db9f77a8/README.MD#try-the-candlestick-chart) cover chart replay, database connectivity and live prices.

## Project documents

- [Feasibility experiments and chart replay](docs/research/feasibility.md)
- [Implementation plan and API contracts](docs/planning/plan.md)
- [Backend architecture, data models and sequence diagrams](docs/architecture/backend-architecture.md)
- [Task checklist](docs/planning/todo.md)

## Database setup

Run these commands in PowerShell from the repository root. For Neon, create a separate disposable test database with a different name and skip to step 4 after `npm ci`. Keep the connection options supplied by Neon.

### 1. Install prerequisites

Install [Node.js](https://nodejs.org/en/download) with npm and [PostgreSQL for Windows](https://www.postgresql.org/download/windows/) with the server and command-line tools. Save the database administrator password during setup. Start the PostgreSQL service and add its `bin` directory to PATH if needed. Reopen PowerShell and check the tools.

```powershell
node --version
npm --version
psql --version
createdb --version
```

### 2. Install project dependencies

Install the locked versions from the repository root.

```powershell
npm ci
```

This installs `pg`, `ws` and `lightweight-charts`. Development dependencies include `typescript`, `typescript-eslint`, ESLint, Playwright and the `@types/node`, `@types/pg` and `@types/ws` declarations. npm scripts use the local compiler, so no global TypeScript installation is required. Node supplies HTTP, crypto and the unit test runner. The browser uses the same server as the API.

### 3. Create local databases

Run once on a fresh local PostgreSQL installation. Choose a password for the new application role when prompted. Use your administrator role in place of `postgres` if different.

```powershell
createuser -U postgres --pwprompt trading_demo
createdb -U postgres --owner=trading_demo trading_demo
createdb -U postgres --owner=trading_demo trading_demo_test
```

### 4. Configure the environment

Copy the example once, preserving any existing local settings.

```powershell
if (!(Test-Path apps/server/.env)) { Copy-Item apps/server/.env.example apps/server/.env }
```

Edit `apps/server/.env`. Uncomment the two URL lines and replace `PASSWORD` with the URL-encoded role password, or use your two Neon connection strings. Keep this file out of version control.

```dotenv
PORT=3000
DATABASE_URL=postgresql://trading_demo:PASSWORD@localhost:5432/trading_demo
TEST_DATABASE_URL=postgresql://trading_demo:PASSWORD@localhost:5432/trading_demo_test
```

Run `npm run build`, then `npm run test:integration`. The database test runs `SELECT 1` on the test database and closes the pool. With neither URL set, this live check is skipped. With only one URL or matching database names, the check fails before connecting. Use different names even across hosts or Neon branches.

Run `npm start`. When `DATABASE_URL` is configured, the server checks the connection with `SELECT 1` before listening. Stop with Ctrl+C to close the pool. The health endpoint stays independent of PostgreSQL.

## Run database migrations

Set `DATABASE_URL` in `apps/server/.env` and check that it points to the intended database. From the repository root, run the following before starting the server.

~~~powershell
npm run build
npm run migrate
~~~

The command reads [numbered SQL files](apps/server/src/infrastructure/database/postgres/migrations/) in order. A fresh database gets `001_users.sql` and `002_sessions.sql`. An existing version 1 database applies only `002_sessions.sql` and keeps its accounts. Run the command again and expect `No pending migrations.`

Each device has an independent session. The server expires it one hour after the last recorded activity or 24 hours after login, whichever comes first. It records activity at most once every five minutes, so the idle timeout can occur up to five minutes early relative to the last action. Passive checks never extend a session.

### Verify login

Run `npm run test:integration` after building with both database URLs configured. The login tests register a fixture account in an isolated schema, replay its cookie and check expiry and revocation.

For a manual check, start the full server and [register a test account](#account-registration). Run this in PowerShell with the same test credentials. The web session keeps the cookie for the second request.

```powershell
$origin = 'http://127.0.0.1:3000'
$account = Get-Credential -Message 'Enter your test email and password'
$body = @{ email = $account.UserName; password = $account.GetNetworkCredential().Password } | ConvertTo-Json
Invoke-RestMethod "$origin/api/auth/login" -Method Post -Headers @{ Origin = $origin } -ContentType 'application/json' -Body $body -SessionVariable login
Invoke-RestMethod "$origin/api/auth/me" -WebSession $login
```

Both calls should return the same ID and email. Without `-WebSession $login`, the second call returns 401. Login and registration share the five-attempt limit.

Use the same PowerShell session to verify page access. The first request follows the redirect to the market heading. The second follows the guest redirect to the sign-in form. PowerShell and your browser keep separate cookies.

```powershell
(Invoke-WebRequest "$origin/login" -UseBasicParsing -WebSession $login).Content
(Invoke-WebRequest "$origin/market" -UseBasicParsing).Content
```

The database role must be able to create objects in the `public` schema and update its comment. The runner refuses to replace an unrelated schema comment. If a file fails, PostgreSQL rolls back the pending batch. Correct the failure and run the command again.

To test migrations and account storage, use `npm run test:integration` with both URLs configured. Each suite creates and removes its own temporary schema in the test database. The test role needs permission to create schemas there.

## Planned application setup

Accounts and live prices are upcoming tasks. Future settings include `NODE_ENV=development` and `MARKET_PROVIDER=kraken`. Live prices require outbound HTTPS and WebSocket access.

The npm scripts load local settings from `apps/server/.env`. Apply migrations before the first start and whenever new migrations land.

```powershell
npm run typecheck
npm run build
npm run migrate
npm run dev
```

`npm run typecheck` checks all workspaces without emitting files. `npm run build` compiles server and test sources into `apps/server/dist/` and browser modules into `apps/client/dist/js/`. `npm run dev` starts the application and watches loaded Node modules. Refresh the browser after frontend changes.

Open [the local app](http://127.0.0.1:3000/) as a guest and expect a redirect to login. Choose **Create account** to [verify registration](#account-registration), then [verify login and page access](#verify-login).

To check the server independently, run this in another PowerShell window.

```powershell
Invoke-RestMethod http://127.0.0.1:3000/api/health
```

Stop the server with Ctrl+C. For a non-watching start, run `npm run build` after source changes, then `npm start` to launch `apps/server/dist/src/server.js`. If port 3000 is occupied, change both `PORT` and `APP_ORIGIN` and use the matching browser URL.

## Planned checks

Stop the local server before browser tests. The test scripts should migrate the isolated test database and Playwright should launch its own server with fixture market data. Install Chromium once and again after browser version changes.

```powershell
npx playwright install chromium
npm run lint
npm run typecheck
npm run build
npm run test:unit
npm run test:integration
npm run test:e2e
```

The [release checklist](docs/planning/todo.md#release-validation) includes a fresh-install walkthrough to verify these instructions against the finished application.
