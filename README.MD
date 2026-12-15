# Trading Demo

A learning project for building a read-only cryptocurrency dashboard with TypeScript, native Node.js and PostgreSQL. Both frontend and backend use strict TypeScript without frameworks. V1 covers account registration, session login, live candlesticks and saved language and theme settings.

**Current status** · The login preview and HTTP scaffold run locally. Sign-in is disabled. Task 6 adds backend configuration and health checks.

## Run locally

Use Node.js 24.13.1 or later in the 24.x line with npm. In PowerShell at the repository root, run the following. No database or environment file is needed yet.

```powershell
npm ci
npm run dev
```

- Open [the login preview](http://127.0.0.1:4174/). Try the theme button and expand **What is Trading Demo?** with Tab and Enter.
- The [HTTP server](http://127.0.0.1:3000/) returns **404** for all routes until routing is implemented.
- Stop both with Ctrl+C. The combined command builds once and loads the preview alongside the backend in one Node process. The two local ports are temporary. Task 9 will serve pages and approved assets through the backend.

## Where files belong

| Workspace | Source | Generated output |
| --- | --- | --- |
| `client/` | `src/pages/` for HTML, `src/styles/` for CSS, `src/main.ts` for browser code. Preview tools and tests live in `scripts/` and `tests/`. | `client/dist/js/` for browser modules, `client/dist/scripts/` and `client/dist/tests/` for Node |
| `server/` | `src/server.ts` for HTTP, `tests/integration/` for server tests | `server/dist/` |
| `shared/` | [Public API types](shared/types/contracts.d.ts) imported with `import type` from `@trading-demo/shared` | Declarations only |

One root lockfile pins all three npm workspaces. Run commands from the root. Keep credentials in the server workspace. Only explicitly listed assets are served by the preview.

## Development commands

| Command | Purpose |
| --- | --- |
| `npm run dev --workspace client` or `npm run preview` | Build and start only the login preview |
| `npm run dev --workspace server` | Build and start only the backend |
| `npm run build` | Compile the frontend, preview tools, backend and tests |
| `npm start` | Start the compiled backend only |
| `npm run check` | Check workspace types, ESLint and Prettier |
| `npm test` | Run both compiled test suites after building |
| `npm test --workspace client` | Check preview assets and access restrictions after building |
| `npm run test:integration` | Run compiled server integration tests |
| `npm run lint:fix` and `npm run format` | Apply lint fixes and formatting |

Refresh after HTML or CSS edits. For browser TypeScript, run `npm run build:client -- --watch` in a second terminal and refresh after compilation. For backend TypeScript use `npm run build:watch`. Node restarts when loaded server modules change.

The root install activates Husky. Before committing, lint-staged checks staged scripts with ESLint and staged scripts, JSON, HTML, CSS and YAML with Prettier. Commit messages must follow Conventional Commits. GitHub Actions installs once, checks, builds and runs both suites.

## Archived proof of concept

[Tasks 1–3](docs/feasibility.md) used a separate [probe at revision 4841bee](https://github.com/AKharitonashvili/Trading-Demo/tree/4841bee3eac0263c7aff693d83d1ae07db9f77a8/poc). To replay the chart, run the commands below from a clone with that revision available. The separate checkout also contains the original [database and feed instructions](https://github.com/AKharitonashvili/Trading-Demo/blob/4841bee3eac0263c7aff693d83d1ae07db9f77a8/README.MD#run-the-probe).

```powershell
git worktree add --detach ../Trading-Demo-probe 4841bee3eac0263c7aff693d83d1ae07db9f77a8
npm ci --prefix ../Trading-Demo-probe/poc
npm run chart --prefix ../Trading-Demo-probe/poc
```

Open [the chart](http://127.0.0.1:4173/) and try **Update last candle**, **Next minute** and **Reset**. Stop with Ctrl+C.

**Render** · Before merging the probe removal, retire the old service or point its Blueprint at a branch retaining `poc/render.yaml` and the `poc/` build directory. The V1 scaffold is local only.

## Project documents

- [Implementation plan and API contracts](tasks/plan.md)
- [Backend architecture, data models and sequence diagrams](docs/backend-architecture.md)
- [Task checklist](tasks/todo.md)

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
if (!(Test-Path server/.env)) { Copy-Item server/.env.example server/.env }
```

Edit `server/.env` with the proposed values below. Replace `PASSWORD` in both URLs with the URL-encoded application role password. Keep this file out of version control. Reserve the test database for disposable test data.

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

The planned npm scripts load local settings from `server/.env`. Apply migrations before the first start and whenever new migrations land.

```powershell
npm run typecheck
npm run build
npm run migrate
npm run dev
```

`npm run typecheck` checks all workspaces without emitting files. `npm run build` compiles server and test sources into `server/dist/` and browser modules into `client/dist/js/`. `npm run dev` starts the development servers and watches loaded Node modules. Refresh the browser after frontend changes.

Open [the local app](http://localhost:3000/) and expect a redirect to login. Register a test account, sign in and refresh the market page. Check that the session survives a refresh and logout blocks access to the dashboard.

To check the server independently, run this in another PowerShell window.

```powershell
Invoke-RestMethod http://localhost:3000/api/health
```

Stop the server with Ctrl+C. For a non-watching start, run `npm run build` after source changes, then `npm start` to launch `server/dist/src/server.js`. If port 3000 is occupied, change both `PORT` and `APP_ORIGIN` and use the matching browser URL.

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
