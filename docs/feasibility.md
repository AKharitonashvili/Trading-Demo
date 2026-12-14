# Trading Demo feasibility checks

## Task 1 · Node.js and PostgreSQL probe

**Initial Render deployment verified with Neon. Redeployment check pending.** [Run locally](../README.MD#run-the-probe) · [Checklist](../tasks/todo.md#feasibility)

The disposable server binds to the supplied `PORT` and runs `SELECT 1 AS probe` through `pg` on every GET to `/api/health`. It checks the returned value before reporting success. The query requires no schema and writes no data.

## Evidence

| Check | Result |
| --- | --- |
| Node 24.13.1, strict TypeScript build and HTTP tests | Passed. Unknown route 404, wrong method 405, thrown error and negative check 503, recovery 200 |
| Local PostgreSQL 17.0, port 34871, first server process | HTTP 200, `{"status":"ok","database":"connected"}` |
| Same database and port after restarting Node | HTTP 200 with the same response |
| Local Node server connected to Neon | HTTP 200, `{"status":"ok","database":"connected"}` with outbound network access |
| [Render health endpoint](https://trading-demo-probe.onrender.com/api/health) on commit `0be2c61` | HTTP 200, `{"status":"ok","database":"connected"}` on the first deployment |

## Hosted verification

1. Create an isolated free project in [Neon](https://console.neon.tech/). Retain the full TLS-enabled connection URL as a secret.
2. Make the probe available on a GitHub branch connected to [Render](https://dashboard.render.com/). Create a Blueprint from that branch with path `poc/render.yaml`. Provide `DATABASE_URL` in Render when prompted. Keep the instance on Free and let Render assign `PORT`.
3. Confirm the build completes. Request `https://<service-host>/api/health` and record the HTTP status, body and deploy ID below. Manually redeploy the same commit, wait until live and repeat. Both responses must be 200 with the connected result.
4. Keep the disposable environment available for the exchange experiment. Retire it after the feasibility review.

| Deployment | ID | HTTP status | Database |
| --- | --- | --- | --- |
| Initial | Deploy ID unavailable, commit `0be2c61` | 200 | connected |
| Redeploy | Pending | — | — |

## Hosting limits

Target cost is $0 within free allowances. [Render Free](https://render.com/docs/free) shares 750 running hours per workspace per month. Builds and outbound traffic have separate limits. [Neon Free](https://neon.com/pricing) includes 100 compute-unit hours per project each month. Frequent database probes can prevent idle compute from sleeping, so the Blueprint leaves the database check for manual verification. Confirm available quotas in the selected accounts before deploying.

## Task 2 · Kraken market data

**Local check passed. Render check pending.** Kraken is the provisional provider. Test Binance if hosted access fails. The local run returned 721 history rows per pair. Both streams matched the REST minute beginning 2026-12-14 18:11 UTC (Unix second 1797271860).

| WebSocket pair | REST pair | Opening price on both feeds | Live close | Later REST close |
| --- | --- | ---: | ---: | ---: |
| BTC/USD | XBTUSD | 46512.50 | 46512.50 | 46512.50 |
| ETH/USD | ETHUSD | 1438.02 | 1438.09 | 1437.96 |

The current minute is still forming. Trades can change the closing price between requests. Compare the opening price and interval start for each pair. The probe ignores snapshots and heartbeats and waits for [Kraken trade updates](https://docs.kraken.com/api/docs/websocket-v2/ohlc/).

One socket serves both subscriptions. An early disconnect, rejection or 60-second timeout fails the run. The probe closes the socket before requesting [history](https://docs.kraken.com/api/docs/rest-api/get-ohlc-data/). Requests are spaced at least 1.1 seconds apart following [Kraken's public API guidance](https://support.kraken.com/articles/206548367-what-are-the-api-rate-limits-). Retry manually after a pause. Automatic reconnection belongs to V1.

Follow the [hosted check instructions](../README.MD#test-kraken-locally) and record the deployed commit and both results here. The browser relay is separate work in tasks 36–39.
