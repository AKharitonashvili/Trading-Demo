# PostgreSQL setup and account testing

[Project home](../README.MD) · [Configure the environment](#4-configure-the-environment) · [Migrations](#run-database-migrations) · [Verify login](#verify-login)

Run commands in PowerShell from the repository root. Start with [the quick start](../README.MD#run-locally) if you only want to explore the public pages.

| Variable | What it connects to |
| --- | --- |
| `DATABASE_URL` | The development database used by the app and migrations |
| `TEST_DATABASE_URL` | A separate disposable database used by integration tests |

## Using Neon

After `npm ci`, open your Neon project. Create separate development and test databases with different names, for example `trading_demo` and `trading_demo_test`. Choose **Connect**, select each database in turn and copy its connection string into the matching variable in [step 4](#4-configure-the-environment). Keep the connection options Neon supplies. Never use the production database for local development or tests.

## Using local PostgreSQL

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

## Run database migrations

Set `DATABASE_URL` in `apps/server/.env` and check that it points to the intended database. From the repository root, run the following before starting the server.

```powershell
npm run build
npm run migrate
```

The command reads [numbered SQL files](../apps/server/src/infrastructure/database/postgres/migrations/) in order. A fresh database gets `001_users.sql`, `002_sessions.sql` and `003_preferences.sql`. Existing databases apply only pending files. Run the command again and expect `No pending migrations.`

The preferences repository returns the system theme and English for accounts without saved settings. The first update creates a row. Later updates preserve omitted fields. Deleting an account removes its preferences.

The database role must be able to create objects in the `public` schema and update its comment. The runner refuses to replace an unrelated schema comment. If a file fails, PostgreSQL rolls back the pending batch. Correct the failure and run the command again.

## Start the server

Run `npm start`. When `DATABASE_URL` is configured, the server checks the connection with `SELECT 1` before listening. Stop with Ctrl+C to close the pool. The health endpoint stays independent of PostgreSQL.

### Account registration

Send `POST /api/auth/register` with the matching origin and a JSON object containing `email` and `password`. Use a password of 9–15 characters without whitespace.

Open [Create account](http://127.0.0.1:3000/register) on the full server. Submit a new test address and password. Expect an account confirmation on the login page. Retry with the same address to see the conflict message. The standalone preview serves the form without an API.

Success returns an empty 201 without a session. Invalid credentials return 400 (`INVALID_INPUT`), duplicate addresses return 409 (`EMAIL_IN_USE`) and a missing database configuration returns 503 (`SERVICE_UNAVAILABLE`). Five attempts per client are allowed in 60 seconds. Further attempts return 429 (`RATE_LIMITED`) with `Retry-After`.

### Verify login

On the full server, open [Sign in](http://127.0.0.1:3000/login) with a registered test account. Try a wrong password. The email should stay filled and focus should return to the password field. Enter the correct password and press Enter without reloading. Check that the Market dashboard displays your email after a refresh. Open `/market` in a separate private browser session to check the guest redirect.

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

Use the same PowerShell session to verify page access. The first request follows the redirect to the dashboard HTML. The second follows the guest redirect to the sign-in form. PowerShell and your browser keep separate cookies.

```powershell
(Invoke-WebRequest "$origin/login" -UseBasicParsing -WebSession $login).Content
(Invoke-WebRequest "$origin/market" -UseBasicParsing).Content
```

Each device has an independent session. The server expires it one hour after the last recorded activity or 24 hours after login, whichever comes first. It records activity at most once every five minutes, so the idle timeout can occur up to five minutes early relative to the last action. Passive checks never extend a session.

### Verify preferences

After the PowerShell login check, run these commands with the same test account. The first request reads both settings. The second saves only the theme. The final request should show the new theme and the original language.

```powershell
$preferences = "$origin/api/preferences"
Invoke-RestMethod $preferences -WebSession $login
Invoke-RestMethod $preferences -WebSession $login -Method Patch -Headers @{ Origin = $origin } -ContentType 'application/json' -Body '{"theme":"dark"}'
Invoke-RestMethod $preferences -WebSession $login
```

Use `light`, `dark` or `system` for the theme and `en`, `ka` or `ru` for the language. The server uses your session to select the account. An empty object, an unsupported value or an extra field such as `userId` returns 400. A request without a valid session returns 401. The browser theme switch does not save to this API yet.

### Verify logout

After the PowerShell login check, use the same terminal and web session. The first call should return 204 with no body. The second should report 401 because the session has ended.

```powershell
(Invoke-WebRequest "$origin/api/auth/logout" -UseBasicParsing -Method Post -Headers @{ Origin = $origin } -ContentType 'application/json' -Body '{}' -WebSession $login).StatusCode
Invoke-RestMethod "$origin/api/auth/me" -WebSession $login
```

A browser signed in separately to the same account should still have access. Select **Sign out** on the dashboard and revisit `/market`. Both should take you to `/login`.

## Run integration tests

Run `npm run build`, then `npm run test:integration`. The database test runs `SELECT 1` on the test database and closes the pool. With neither URL set, this live check is skipped. With only one URL or matching database names, the check fails before connecting. Use different names even across hosts or Neon branches.

To test migrations and account storage, use `npm run test:integration` with both URLs configured. Each suite creates and removes its own temporary schema in the test database. The test role needs permission to create schemas there.
