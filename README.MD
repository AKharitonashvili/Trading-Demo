# Trading Demo

A learning project for building a read-only cryptocurrency dashboard with TypeScript, native Node.js and PostgreSQL. Both frontend and backend use strict TypeScript without frameworks. V1 covers account registration, session login, live candlesticks and saved language and theme settings.

**Status — V1 frontend and backend scaffolds.** The login page runs in a separate local preview until the application serves page routes. [Feasibility experiments](docs/feasibility.md) remain isolated in `poc/`.

## Preview the sign-in page

From the repository root, run `npm ci` once after cloning and then `npm run preview`. Open [the preview](http://127.0.0.1:4174/). Try **Dark mode** or expand **What is Trading Demo?** using Tab and Enter. The sign-in fields are disabled until authentication is implemented.

The preview serves only the login template, two stylesheets and the compiled browser module. Refresh after editing HTML or CSS. For TypeScript edits, run `npm run build:client -- --watch` in a second terminal and refresh after compilation. Stop the preview with Ctrl+C.

## Run the V1 scaffold

Use Node.js 24.13.1 or later in the 24.x line. Run these commands in PowerShell from the repository root.

```powershell
npm ci
npm run build
npm run test:integration
npm start
```

Open [the local server](http://127.0.0.1:3000/). All paths currently return **404** because routes and pages are still pending. The integration test verifies this response. No database or environment file is required for the scaffold. Stop with Ctrl+C.

For development, run `npm run dev` instead of `npm start`. It builds once and restarts Node when compiled modules change. Run `npm run build:watch` in a second terminal to compile TypeScript edits automatically.

## Try the candlestick chart

From the repository root with Node.js 24, install the probe dependencies once and launch the preview.

```powershell
npm ci --prefix poc
npm run chart --prefix poc
```

Open [the local chart](http://127.0.0.1:4173/). Select **Update last candle** to change the latest close while keeping 60 candles. Select **Next minute** to append candle 61. **Reset** restores the recorded hour. Press Ctrl+C in the terminal to stop the preview.

The replay uses recorded Kraken BTC/USD prices and the locally installed Lightweight Charts library. It runs independently of Neon and the hosted probe. No credentials or live connection are needed after installation.

## Development tools

Run `npm ci` at the repository root once after cloning. This installs the shared development tools and activates Husky in this checkout. The probe has its own dependencies and still needs a separate install under `poc/`.

| Root command | Purpose |
| --- | --- |
| `npm run check` | Run TypeScript, ESLint and Prettier checks without changing files |
| `npm run typecheck` | Check the browser, server and probe types without writing files |
| `npm run build:client` | Compile browser modules from `client/` into `public/js/` |
| `npm run typecheck:server` | Check only V1 backend types |
| `npm run lint:fix` | Apply safe ESLint fixes where available |
| `npm run format` | Format all supported code and configuration files |
| `npm --prefix poc test` | Compile the probe and run its tests |

Before a commit, lint-staged checks staged scripts with ESLint and staged scripts, JSON, HTML, CSS and YAML with Prettier. Fix any reported problems and stage the corrections before retrying. Generated files, lockfiles and Markdown are outside the formatting checks. The commit message must follow Conventional Commits, for example `feat(poc): validate market data`.

Install both dependency sets before running repository-wide checks. From the root, run `npm ci` and `npm ci --prefix poc`. GitHub Actions runs the checks, server build, integration tests and probe tests on pull requests and pushes to main.

ESLint uses strict type-aware rules for source and tests. Handle rejected promises, narrow unknown data before using it and use type-only imports. Sort imports by binding within groups separated by blank lines. Prettier handles formatting. Install the recommended VS Code extensions for fixes and formatting on save.

## Run the probe

Use Node.js 24.13.1 or later in the 24.x line. Run the following from the repository root in PowerShell. The automated test uses a simulated database and needs no credentials.

```powershell
Set-Location poc
npm ci
npm test
if (!(Test-Path .env)) { Copy-Item .env.example .env }
```

Set `DATABASE_URL` in `poc/.env` to an existing PostgreSQL database URL. Keep Neon TLS settings intact if using Neon. No migrations are needed. Run `npm start` from `poc/` after the test builds the server. Open [GET /api/health](http://localhost:3000/api/health) or run the following in a second terminal.

```powershell
Invoke-RestMethod http://localhost:3000/api/health
```

Expect `status: ok` and `database: connected`. A failed query returns HTTP 503. Stop with Ctrl+C. Rebuild after edits with `npm run build`.

## Test Kraken locally

From `poc/`, run `npm run feed` after installing dependencies. No exchange credentials, database or running web server are needed. The command listens for a live trade on both BTC/USD and ETH/USD, then fetches one-minute price history. It exits after comparing timestamps and opening prices. A quiet market can trigger the 60-second wait limit.

For a hosted check, deploy the updated probe and set `RUN_FEED_PROBE=true` in Render's environment. Each server start then runs one check in the background. Look for `Kraken check passed for both pairs` in the logs. Disable the flag after verification. The database health endpoint is independent of this check.

## Project documents

- [Implementation plan and API contracts](tasks/plan.md)
- [Backend architecture, data models and sequence diagrams](docs/backend-architecture.md)
- [Task checklist](tasks/todo.md) · [Start with the disposable proof of concept](tasks/todo.md#feasibility)

## Planned local setup

The remaining instructions describe later V1 tasks. The migration, unit and browser test scripts are reserved for their corresponding implementations. Use the scaffold instructions above for the current version.

Run the commands in PowerShell from the repository root. The proposed development baseline is Node.js 24 with npm and PostgreSQL 17 with command-line tools.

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
if (!(Test-Path .env)) { Copy-Item .env.example .env }
```

Edit `.env` with the proposed values below. Replace `PASSWORD` in both URLs with the URL-encoded application role password. Keep this file out of version control. Reserve the test database for disposable test data.

```dotenv
NODE_ENV=development
PORT=3000
APP_ORIGIN=http://localhost:3000
DATABASE_URL=postgresql://trading_demo:PASSWORD@localhost:5432/trading_demo
TEST_DATABASE_URL=postgresql://trading_demo:PASSWORD@localhost:5432/trading_demo_test
MARKET_PROVIDER=kraken
```

Kraken passed the hosted feasibility checks. Live prices require outbound HTTPS and WebSocket access.

### 5. Run the application

The planned npm scripts load local settings from `.env`. Apply migrations before the first start and whenever new migrations land.

```powershell
npm run typecheck
npm run build
npm run migrate
npm run dev
```

`npm run typecheck` checks both strict TypeScript projects without emitting files. `npm run build` compiles server and test sources into `dist/` and browser modules into `public/js/`. `npm run dev` watches both projects and restarts Node on server changes. Refresh the browser after frontend changes.

Open [the local app](http://localhost:3000/) and expect a redirect to login. Register a test account, sign in and refresh the market page. Check that the session survives a refresh and logout blocks access to the dashboard.

To check the server independently, run this in another PowerShell window.

```powershell
Invoke-RestMethod http://localhost:3000/api/health
```

Stop the server with Ctrl+C. For a non-watching start, run `npm run build` after source changes, then `npm start` to launch `dist/src/server.js`. If port 3000 is occupied, change both `PORT` and `APP_ORIGIN` and use the matching browser URL.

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

The [release checklist](tasks/todo.md#release-validation) includes a fresh-install walkthrough to verify these instructions against the finished application.
