# Development guide

[Project home](../README.MD) · [Commands](#development-commands) · [API checks](#check-the-backend) · [Request logs](#request-logs) · [Database](database.md) · [CSS](#writing-styles)

Run commands in PowerShell at the repository root after [installing dependencies](../README.MD#run-locally).

## Development commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Build both apps and start the server at http://127.0.0.1:3000 |
| `npm run dev --workspace apps/client` or `npm run preview` | Build and preview the login, registration and 404 pages on port 4174 without an API |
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

To publish a script, stylesheet, image or translation, add its URL, file and content type to the [public asset list](../shared/public-assets/src/config/public-assets.config.ts). Run `npm run build` from the root to compile the list for both servers. Keep HTML pages out of this list.

Refresh after HTML or CSS edits. For browser TypeScript, run `npm run build:client -- --watch` in a second terminal and refresh after compilation. For backend TypeScript use `npm run build:watch`. Node restarts when loaded server modules change.

The root install activates Husky. Before committing, lint-staged checks staged scripts with ESLint and staged scripts, JSON, HTML, CSS and YAML with Prettier. Commit messages must follow Conventional Commits. GitHub Actions runs one root install, checks, builds and runs both workspace suites.

### Continuous integration

The [PR label workflow](../.github/workflows/label-pr.yml) uses [file patterns](../.github/labeler.yml) to label pull requests when opened, reopened, updated with commits or marked ready for review. For example, editing `apps/server/src/modules/auth/controllers/login.controller.ts` adds both `server` and `server-auth`. A PR can match several areas.

GitHub removes a configured label when the changed files no longer match it. Labels outside the configuration, such as `bug`, stay untouched. Create a repository label before adding a new mapping. The workflow uses `pull_request` and never checks out PR code. It skips forks and Dependabot because their tokens can be read-only. Label those PRs manually. The separate quality workflow still runs for them.

[Code quality](../.github/workflows/quality.yml) runs on pull requests and pushes to `main`. The `check` job starts a disposable PostgreSQL 17 service on the GitHub runner's loopback interface. It builds the app, applies migrations to `trading_demo_test` and runs all workspace tests. The two database URLs belong to the runner. This workflow needs no Neon credentials.

## Local ports and origins

The server listens on `127.0.0.1` and defaults to port `3000`. To change it, copy the example once from the repository root.

```powershell
if (!(Test-Path apps/server/.env)) { Copy-Item apps/server/.env.example apps/server/.env }
```

Edit `PORT` in `apps/server/.env`, restart the server and use the new port in the URL. Choose a decimal integer from 1 to 65535. A blank or invalid value stops startup. An existing shell variable takes precedence over the file.

Optionally set `HOST` to an IP address or `localhost` without a protocol or port. For example, `HOST=localhost` and `PORT=8080` let you open `http://localhost:8080`. Binding to `0.0.0.0` exposes the listener on all IPv4 interfaces. Keep the loopback default for local development.

Render supplies `PORT` and `RENDER_EXTERNAL_URL`. Leave `HOST` unset there to listen on `0.0.0.0` by default. The public Render URL remains the browser origin unless you set `APP_ORIGIN` for a custom domain.

## Check the backend

With the server running, open a second PowerShell terminal and run the following.

```powershell
Invoke-RestMethod http://127.0.0.1:3000/api/health
```

Expect HTTP 200 with `{"status":"ok"}`. This public endpoint confirms that Node can respond to requests. It makes no database or exchange calls.

The [router](../apps/server/src/core/http/http.router.ts) matches the exact path and HTTP method. Try these requests in PowerShell while the server is running.

```powershell
curl.exe -i "http://127.0.0.1:3000/api/health?check=1"
curl.exe -i -X POST http://127.0.0.1:3000/api/health
curl.exe -i http://127.0.0.1:3000/api/unknown
```

The query still returns 200. The POST returns 405 with `Allow: GET`. The unknown path returns 404.

### Request logs

Each request reaching the router produces one line. Locally, the server shows local time, level, method, registered path, status and duration. Terminals with color support show `INFO` in green, `WARN` in yellow and `ERROR` in red. Interrupted requests end with `interrupted` and show `---` if headers never went out.

```text
10:00:14  INFO   GET    /api/health               200     3ms
10:00:15  WARN   POST   /api/health               405     1ms
10:00:16  WARN   GET    unmatched                 404     1ms
```

On Render or with `NODE_ENV=production`, the server writes JSON with a UTC timestamp, request ID, level, method, registered path, status, duration in milliseconds and outcome. Match the `X-Request-Id` response header to `requestId` in the JSON. Both formats omit queries, headers, bodies and exception details. Unknown paths appear as `unmatched`.

Successful responses and redirects use `INFO` on standard output. Client errors and interrupted connections use `WARN` on standard error. Server errors always use `ERROR` on standard error, even if the connection was interrupted. An interrupted response keeps its sent status or reports `null` if headers never went out. Completion means Node finished writing the response. It cannot confirm delivery to the browser.

### Write requests

The browser's `Origin` header must match the configured origin. Locally this defaults to HTTP with the configured host and port. Wildcard listeners use the corresponding loopback address (`127.0.0.1` or `::1`) as the browser host. Set `APP_ORIGIN` explicitly if your browser uses a different address. For deployment, use the public HTTPS origin without a path.

Registered POST and PATCH routes require UTF-8 JSON with `Content-Type: application/json` and a maximum body of 16 KiB. Run `npm run build` followed by `npm run test:integration` to check request validation and registration with the [test database](database.md).

### Browser API client

The [API client](../apps/client/src/api.ts) provides `api.get(path)`, `api.post(path, body)` and `api.patch(path, body)` for same-origin `/api/` paths. The browser manages cookies. A POST without a body sends `{}`.

Check `result.ok` before using a response. On success, validate `result.data` against the endpoint's expected fields. Empty 201 and 204 responses return `null`. On failure, use `result.status` and `result.code` for decisions. Pass the code to `setMessage` only when displaying an error so silent failures do not load a dictionary. Status zero means no HTTP response was available.

Run `npm run build` and `npm test --workspace apps/client` to check the client without a database. The [registration form](../apps/client/src/register.ts) uses the API client and renders local messages as text.

## Where files belong

| Workspace | Source | Generated output |
| --- | --- | --- |
| `apps/client/` | `src/pages/` for HTML, `src/styles/` for CSS, `src/main.ts` for browser code. Preview tools and tests live in `scripts/` and `tests/`. | `apps/client/dist/js/` for browser modules, `apps/client/dist/scripts/` and `apps/client/dist/tests/` for Node |
| `apps/server/` | [server.ts](../apps/server/src/server.ts) starts the process. [app.ts](../apps/server/src/app.ts) connects the router, middleware and features. See [backend ownership](architecture/backend-architecture.md#backend-ownership). | `apps/server/dist/` |
| `shared/public-assets/` | Public file mappings shared by preview and production | `shared/public-assets/dist/` |
| `shared/contracts/` | [Public API types](../shared/contracts/src/index.d.ts) imported with `import type` from `@trading-demo/contracts` | Declarations only |

### Where types belong

| Used by | Location | Example |
| --- | --- | --- |
| One feature or module | Its own `models/` folder | [Auth sessions](../apps/server/src/modules/auth/models/session.model.ts) |
| Multiple features in one app | That app's `src/shared/models/` | [Server router](../apps/server/src/shared/models/router.model.ts), [browser API results](../apps/client/src/shared/models/api.model.ts) |
| Browser and server | [Public contracts](../shared/contracts/src/models/) grouped by feature and exported through `@trading-demo/contracts` | [Public user](../shared/contracts/src/models/auth.model.d.ts) |

Group related declarations in a named model file. Keep credentials, database rows and session internals inside the server. Import types with `import type`.

Custom ESLint rules live in [tooling/eslint](../tooling/eslint/). The root ESLint configuration checks TypeScript spacing, client styles and server architecture.

Run `npm run lint:fix` to add blank lines around type declarations, interfaces, and control-flow blocks, and before returns that follow another statement. Consecutive variables and fields stay together. Run `npm run format` afterward. Prettier preserves these blank lines.

npm discovers cross-application workspaces under `shared/*` and applications under `apps/*`. Each app keeps its own reusable code in `src/shared/`. One root lockfile covers all workspaces. Run commands from the root. Keep credentials in the server workspace. Register protected HTML in [the page routes](../apps/server/src/modules/pages/pages.routes.ts).

## Writing styles

Leave one blank line between neighboring CSS blocks, including inside media queries. Run `npm run lint:css -- --fix` to insert missing lines. VS Code also runs ESLint fixes on explicit save with the ESLint extension enabled.

Start with [existing components](../apps/client/src/styles/components.css) such as `.button`, `.text-field` and `.field-label`. Use shallow class selectors and reserve IDs for scripting and accessibility. Reuse [shared CSS variables](../apps/client/src/styles/global.css) for colors, spacing, radii and motion. For example, use `padding: var(--space-3) var(--space-4)`. Zero and `auto` can stay literal.

Use relative font sizes and put optional transitions inside `@media (prefers-reduced-motion: no-preference)`. ESLint checks CSS in the editor, staged files and CI. Prettier handles formatting. After building, `npm test --workspace apps/client` also checks the login styles together so unresolved variables across files are caught.

## Browser tests

Run `npm run build` and `npm run test:e2e` from the root. Playwright needs Chromium (`npx playwright install chromium`) or an installed Chrome browser. For Chrome, set `$env:PLAYWRIGHT_CHANNEL = 'chrome'` in PowerShell before running the tests.

The [missing page](../tests/e2e/missing-page.spec.ts) and [market settings](../tests/e2e/settings.spec.ts) tests use a local server with simulated accounts and need no database. They check guest network requests, retries and session expiry. Track the remaining work in the [release checklist](planning/todo.md#release-validation).
