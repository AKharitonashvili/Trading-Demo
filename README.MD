# Trading Demo

A learning project for building a read-only cryptocurrency dashboard with TypeScript, native Node.js and PostgreSQL. Both frontend and backend use strict TypeScript without frameworks. V1 covers account registration, session login, live candlesticks and saved language and theme settings.

**Status — Task 1.** The disposable TypeScript probe in `poc/` successfully queried Neon from Render. [Verification after redeployment](docs/feasibility.md) is pending. The V1 application is still in planning.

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

## Project documents

- [Implementation plan and API contracts](tasks/plan.md)
- [Backend architecture, data models and sequence diagrams](docs/backend-architecture.md)
- [Task checklist](tasks/todo.md) · [Start with the disposable proof of concept](tasks/todo.md#feasibility)

## Planned local setup

The remaining instructions describe the future V1 project at the repository root. They do not apply to the disposable probe.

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

Once the scaffold includes `package.json` and `package-lock.json`, run the following.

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

Kraken is the first provider to evaluate. The proof of concept will determine the final provider and any additional settings. Live prices require outbound HTTPS and WebSocket access.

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
