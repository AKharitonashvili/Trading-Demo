# Task 1 · Node.js and PostgreSQL probe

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
