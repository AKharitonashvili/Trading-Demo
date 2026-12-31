# Trading Demo

**[Open the demo](https://trading-demo-v1.onrender.com) · [Run locally](#run-locally) · [Documentation](#documentation) · [Roadmap](docs/planning/todo.md)**

Trading Demo is a read-only cryptocurrency dashboard in development. The goal is to follow live prices and explore candlestick charts without placing trades or managing funds.

This is a learning project. You can trace a request from a browser form through a custom Node.js router to PostgreSQL, all in TypeScript.

## What works today

- **In the browser** choose English, ქართული or Русский and a System, Light or Dark theme. Guest pages remember both choices in this browser. You can also create an account and sign in. The protected `/market` dashboard shows your email and lets you sign out.
- **Through the API** you can check your session with `GET /api/auth/me` and [sign out of one device](docs/database.md#verify-logout) with `POST /api/auth/logout`.
- **Trading pairs** are available through `GET /api/market/symbols`. After signing in locally, [open the pair list](http://127.0.0.1:3000/api/market/symbols) to see which of BTC/USD and ETH/USD are online. The server uses Kraken’s public API without an API key.
- **Account settings** follow you across browsers. Sign in to restore your saved language and theme, then change either on Market to save it [through the API](docs/database.md#verify-preferences). Signing out restores this browser’s guest choices. If a save fails, select **Retry** before leaving the page.

To try the dashboard separately, run `npm run preview` and open [the Market preview](http://127.0.0.1:4174/market). The sample account stores settings in memory until you sign out or restart the preview server. **Sign out** returns to the sign-in page without changing any real session.

## Run locally

Install [Git](https://git-scm.com/downloads) and [Node.js 24](https://nodejs.org/en/download) with npm. Use version 24.13.1 or newer in the 24.x series.

### Try the public pages

Run these commands in PowerShell. If you already have the repository open, start at `npm ci`. Run it again after a workspace is moved or renamed to refresh local package links.

```powershell
git clone https://github.com/AKharitonashvili/Trading-Demo.git
cd Trading-Demo
npm ci
npm run dev
```

Open **[127.0.0.1:3000](http://127.0.0.1:3000/)**. You should see the sign-in page. Try the theme picker or open the [health check](http://127.0.0.1:3000/api/health). Press **Ctrl+C** to stop the server.

To change the local address, set `HOST` and `PORT` in `apps/server/.env` and restart. Both are optional. See the [development guide](docs/development.md).

### Enable accounts

Registration and sessions need PostgreSQL. Follow the [database setup guide](docs/database.md) to configure local PostgreSQL or Neon in `apps/server/.env`. Check that `DATABASE_URL` points to your development database before running migrations.

```powershell
npm run build
npm run migrate
npm start
```

[Create an account](http://127.0.0.1:3000/register), then sign in with the same email and password. Refresh the Market page to check that you stay signed in. See [login checks](docs/database.md#verify-login) for more detail.

## Stack

| Area | Technology |
| --- | --- |
| [Frontend](apps/client/src/) | TypeScript, HTML, CSS and native browser APIs |
| [Backend](apps/server/src/) | Node.js HTTP server, custom router and cookie sessions |
| [Public assets](shared/public-assets/src/config/public-assets.config.ts) | Shared list of scripts, styles, images and translations served by preview and production |
| [Shared API types](shared/contracts/src/models/) | TypeScript declarations shared through npm workspaces |
| [Database](apps/server/src/infrastructure/database/postgres/) | PostgreSQL, `pg` and SQL migrations |
| Quality and delivery | Node.js test runner, ESLint, Prettier, GitHub Actions and Render |

## Documentation

| Goal | Start here |
| --- | --- |
| Set up accounts or test login | [PostgreSQL and Neon](docs/database.md) |
| Find a command, run tests or read request logs | [Development guide](docs/development.md) |
| Understand how requests and sessions work | [Backend diagrams and data models](docs/architecture/backend-architecture.md) |
| Explore API endpoints and upcoming work | [Implementation plan](docs/planning/plan.md) · [Task checklist](docs/planning/todo.md) |
| Deploy the app | [Render deployment](docs/deployment.md) · [GitHub branch rules](docs/main-protection.md) |
| See the early chart experiments | [Kraken, WebSockets and Lightweight Charts](docs/research/feasibility.md) |

## Archived proof of concept

<details>
<summary>Recover the original chart and database experiments</summary>

The [feasibility report](docs/research/feasibility.md) preserves the results from tasks 1 through 3. To recover the probe in a separate checkout, run the following from the repository root.

```powershell
git worktree add --detach ../Trading-Demo-probe 4841bee3eac0263c7aff693d83d1ae07db9f77a8
npm ci --prefix ../Trading-Demo-probe/poc
npm test --prefix ../Trading-Demo-probe/poc
```

The [original instructions](https://github.com/AKharitonashvili/Trading-Demo/blob/4841bee3eac0263c7aff693d83d1ae07db9f77a8/README.MD#try-the-candlestick-chart) cover chart replay, database connectivity and live prices.

</details>
