# Deploy Trading Demo V1

## Before the first launch

1. Merge the PostgreSQL CI, runtime, startup and Blueprint changes into `main`. Check that the latest **Code quality** run passed with database tests enabled. Activate the main branch rule in GitHub after reviewing it.
2. Check remaining free hours on Render and Neon usage before creating anything. The old `trading-demo-probe` service used the archived `poc/` directory. Check its auto-deploy settings separately and avoid running two services against a limited free allowance.
3. Use a dedicated Neon database for V1. Keep development and test databases separate. The migration role must be able to create tables and update the public schema comment. Store the URL in Render as `DATABASE_URL`. Keep it out of Git and GitHub Actions.
4. When ready for a live deployment, select **New → Blueprint** in Render and connect this repository. Select `main` and the root `render.yaml`. Confirm one free web service, no paid resources and the intended database before applying. Applying the Blueprint starts the first deployment.

## Release sequence

Render builds the repository from its root with development dependencies for the TypeScript compiler. It runs `npm run start:render` on every start, including restarts. The command runs `npm run migrate` first. Only a successful exit starts the HTTP server. Migration files must ship with the compiled output.

The migration lock serializes runners. Applied files are skipped on restart. A failed pending batch rolls back. Keep schema changes compatible with the previous server version because it can still serve requests while the new version starts.

Use Render's automatic deploy setting **After CI Checks Pass** for subsequent pushes to `main`. Keep a single deployment trigger. Do not also configure an Actions deploy hook. Keep the Blueprint path and any automatic Blueprint sync under review because configuration changes can also trigger service updates.

## Recovery

Check the failed deploy logs and record the previous live commit from Render's deployment history. For a failed migration, fix the unapplied SQL and rerun checks before merging. If an application failure follows a successful migration, confirm the prior version supports the current schema before rolling back to it in Render. Rolling back the application does not undo committed SQL. Recheck automatic deploy settings after recovery.

## Local rehearsal

Use an isolated checkout with `DATABASE_URL` pointing at a disposable PostgreSQL database. Run `npm ci`, `npm run build` and `npm run start:render`. Check `/api/health` and restart. Expect no pending migrations on the second start. To test the failure path, use a disposable copy with a deliberately failing next migration and verify a nonzero exit before the server listens. Never commit that fixture.
