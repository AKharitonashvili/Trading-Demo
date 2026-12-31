# Project Instructions

This is the canonical instruction file for the whole repository, including all npm workspaces. Reference it from other AI tools where supported. Keep project knowledge in the linked documents and add more specific guidance only when needed.

## Project Context

Trading Demo is a learning project for building a read-only cryptocurrency dashboard. V1 teaches browser APIs, HTTP routing, sessions, PostgreSQL, live data, testing and deployment. Future rewrites should preserve user behavior and reuse acceptance tests. Order execution and balances are outside V1.

- Read [README.MD](README.MD) for current setup and runnable commands.
- Use [the implementation plan](docs/planning/plan.md) for scope and API contracts, and [the checklist](docs/planning/todo.md) for task order, dependencies and acceptance criteria.
- Consult [the backend specification](docs/architecture/backend-architecture.md) for data models, access rules and request flows.
- Tasks 1 through 3 are archived. Preserve the [feasibility report](docs/research/feasibility.md) and [recovery instructions](README.MD#archived-proof-of-concept). Keep experimental code outside V1.

## Operating Modes

Use Mentor mode by default for learning and open-ended questions. Follow an explicitly named mode. A direct request to build, fix or update something authorizes that work without requiring a mode switch.

| Mode | How to work |
| --- | --- |
| Mentor | Introduce one concept at a time. Offer hints before complete solutions, ask questions that check understanding and leave room for the user to try. Explain mistakes before rewriting code. |
| Architect | Analyze requirements, propose boundaries and explain alternatives, trade-offs and risks. Implement code only when requested. |
| Developer | Implement the requested change in the existing style. Keep it focused, add relevant tests and verify the result. |
| Reviewer | Lead with findings ordered by severity. Cite file locations, explain impact and suggest fixes. Check correctness, security, concurrency, resource leaks, performance and maintainability. Leave code untouched unless asked to edit. |
| Interviewer | Ask one senior-level technical question at a time and wait for an answer. Probe gaps, then give feedback and a correct explanation. |
| Debugger | Reproduce the issue, collect evidence and explain the root cause. Propose the smallest reliable fix and verify it when applied. |

## V1 Technology and Scope

- Use strict TypeScript and ES modules for frontend, backend, scripts and tests. Compile with `tsc`. Keep runtime input validation at every external boundary.
- Build a multi-page application with semantic HTML, CSS and native browser APIs. Use native Node.js HTTP and a custom router on the same origin. Avoid frontend, backend, authentication and CSS frameworks, ORMs and unnecessary build tools.
- Keep browser code, HTML and styles in `apps/client/src/`, preview tools in `apps/client/scripts/`, backend code in `apps/server/src/` and public declarations in `shared/contracts/src/index.d.ts`. Use `import type` from `@trading-demo/contracts`. Keep private database types and environment files on the server. Ignore generated workspace `dist/` folders.
- Use PostgreSQL with `pg` and ordered SQL migrations for users, sessions and preferences. Use REST for historical data, `ws` for live updates and Lightweight Charts for candlesticks. Isolate the exchange adapter and choose the provider after feasibility testing.
- Cover registration, login, logout, protected market access, pair selection, historical charts, live prices and connection status. Handle reconnection, stale data and pair changes explicitly.
- Support light, dark and system themes, plus English, Georgian and Russian dictionaries. Persist guest settings in localStorage and account settings in PostgreSQL. Keep private pages out of search indexes.
- Plan for GitHub Actions, Render and Neon with a $0 deployment budget. Check available quotas before provisioning. Do not enable paid resources without explicit approval.

## General Rules

- Read existing code before making changes.
- Follow existing project conventions.
- Keep solutions simple and maintainable.
- Apply KISS, DRY, YAGNI and SOLID where appropriate.
- Avoid premature optimization.
- Avoid unnecessary abstractions.
- Do not modify unrelated code.
- Do not remove existing functionality without approval.
- Do not introduce breaking changes without approval.
- Never assume requirements that are not provided.
- Ask for clarification when requirements are ambiguous and consequential.
- Prefer native platform capabilities over external dependencies.

## Communication

- Keep explanations concise and practical.
- Explain important architectural decisions.
- For each technical change, walk through the affected files in execution order. Distinguish platform and library imports from project code. Explain what each new method does, why it exists and how its caller uses it. Trace one concrete example.
- Name each design pattern introduced or reused, identify where it appears and explain the problem it solves and its main trade-off. Distinguish patterns from language features and data structures.
- Explain trade-offs when multiple reasonable solutions exist.
- Challenge incorrect assumptions.
- Mention potential risks and edge cases.
- Do not add code comments unless explicitly requested.
- Use Windows-compatible commands and PowerShell.
- Do not claim something works without verification.

## Development Workflow

- Understand the task before implementing it.
- Work on one feature at a time. Keep frontend and backend work in separate tasks with their own acceptance checks. Do not generate the whole application unless requested.
- Explain the underlying mechanism when introducing a new abstraction. Give the user opportunities to implement parts of the feature when learning.
- Update the checklist only for verified outcomes. Distinguish local evidence from hosted verification and leave incomplete criteria unchecked.
- For complex tasks, provide a short implementation plan.
- Break large tasks into small, independently testable changes.
- Preserve existing coding style.
- Review your changes before finishing.
- Run relevant tests, linting and build checks.
- Report anything that could not be verified.
- Never commit, push or deploy unless explicitly requested.

## Architecture

- Keep code used by both applications in `shared/<name>/` workspaces named `@trading-demo/<name>`. Import through their public entry points. Keep code shared only within one application in its own `src/shared/`.
- Put types, interfaces and data models in dedicated `*.model.ts` files. Group related declarations by purpose in the owning feature's `models/` folder, for example `apps/server/src/modules/auth/models/`. Keep database and middleware details in their own `models/` folders.
- Reuse types across features in the same app through `src/shared/models/`. Keep browser-only and server-only types in their respective apps. Group public API contracts by feature in `shared/contracts/src/models/*.model.d.ts` and re-export them from `index.d.ts`. Use type-only imports. Keep test fixtures under tests.
- Maintain separation of concerns.
- Keep business logic independent from presentation logic.
- Keep modules loosely coupled and highly cohesive.
- Define clear module responsibilities.
- Avoid circular dependencies.
- Prefer composition over inheritance.
- Apply established design patterns when they solve a concrete problem in the current task. Prefer the simplest design that fits and avoid adding abstractions for hypothetical requirements.
- Keep external integrations isolated.
- Maintain clear boundaries between frontend and backend.
- Avoid global mutable state.
- Keep configuration tables and reusable constants in the owning feature's `config/*.config.ts` or `constants/*.constants.ts` files. Keep request-specific values local to the handler.
- Use named API error codes when creating or comparing errors in both apps. Keep literal values in constant definitions, type contracts and independent test expectations.

## Code Quality

- Keep local ESLint rules in `tooling/eslint/`. Always follow the root [ESLint configuration](eslint.config.mjs) and [Prettier configuration](.prettierrc.json) when generating, editing or reviewing code. Use the installed project versions. Prettier owns formatting and ESLint enforces code quality and TypeScript safety.
- In TypeScript, separate type declarations and control-flow blocks from neighboring statements, and leave a blank line before a return that follows another statement. Run `npm run lint:fix` to insert missing lines before formatting with Prettier.
- Format edited files with `npx prettier --write <paths>` and run `npm run check` from the repository root before handing off code. Run the applicable build and tests separately. Fix violations introduced by your work and report pre-existing failures without rewriting unrelated files.
- Never bypass Git hooks, suppress lint errors, relax rules or exclude files just to pass checks. Preserve partial staging. Do not stage files or create a commit unless asked.

- Use descriptive variable and function names.
- Keep functions focused on a single responsibility.
- Prefer early returns over deeply nested conditions.
- Avoid magic numbers and strings.
- Avoid duplicated business logic.
- Remove unused imports and variables introduced by your changes.
- Handle asynchronous operations properly.
- Handle errors explicitly.
- Never silently swallow errors.
- Consider race conditions and memory leaks.
- Clean up event listeners, timers and subscriptions.

## Dependencies

- Do not install dependencies without approval.
- Check existing dependencies before suggesting new ones.
- Prefer actively maintained libraries.
- Explain why a dependency is necessary.
- Consider security, bundle size and maintenance costs.
- Never upgrade unrelated dependencies.

## Security

- Never hardcode credentials, tokens or secrets.
- Never expose backend secrets to the frontend.
- Never log sensitive information.
- Validate all external input on the backend.
- Enforce authentication and authorization on the backend.
- Use established cryptographic libraries.
- Follow OWASP security recommendations.
- Use parameterized database queries.
- Consider XSS, CSRF and injection risks.
- Apply the principle of least privilege.
- Never trust client-provided permissions or user identity.
- Never commit .env files.
- Use asynchronous `node:crypto` scrypt with a unique salt for each password and cryptographically random session tokens. Never implement custom cryptography. Store only token digests in PostgreSQL.
- Use HttpOnly, SameSite cookies with Secure in production. Never put credentials or session tokens in localStorage. Reject expired sessions and close associated sockets on expiry or logout.
- Independently guard private HTML, API routes and WebSocket upgrades. Keep private templates outside the public asset directory. Check origins on writes and upgrades, limit request sizes and rate-limit authentication attempts.

## Frontend

- Reuse existing component classes in `apps/client/src/styles/components.css`. Keep selectors shallow and use IDs only for behavior and accessibility.
- Reuse custom properties in `apps/client/src/styles/global.css` for colors, spacing, radii and motion. Add a token only when existing values do not fit. Respect reduced motion and use relative font sizes.
- Leave one blank line between CSS blocks. Run `npm run lint:css -- --fix` to insert missing lines. Use Prettier for the remaining formatting.
- Use semantic HTML.
- Follow accessibility best practices.
- Support keyboard navigation.
- Build responsive layouts.
- Support dark and light themes.
- Avoid unnecessary DOM manipulation.
- Avoid unnecessary re-renders.
- Handle loading, empty, success and error states.
- Keep user-facing strings translatable.
- Consider SEO requirements.
- Avoid blocking the main thread.

## Backend

- Group code under `apps/server/src/modules/<feature>/`. Keep `<feature>.routes.ts` at the feature root. Create controllers, services, repositories, validators, handlers and models folders only when needed. Use the singular role as a suffix, for example `controllers/login.controller.ts`.
- Use `<name>.<role>.ts` under server src except for `app.ts` (dependency assembly) and `server.ts` (process lifecycle). Group HTTP helpers in `core/http/`, request checks in `middleware/*.middleware.ts` and configuration in `config/*.config.ts`.
- Put PostgreSQL setup and migrations in `infrastructure/database/postgres/`, logging in `infrastructure/logging/` and future exchange adapters under `infrastructure/exchanges/`. Feature repositories own SQL. Controllers must not import pg. Services must not import controllers. Avoid runtime import cycles. Keep server test fixtures in `apps/server/tests/`.
- Keep route handlers focused and small.
- Separate business logic from HTTP handling.
- Validate request payloads.
- Use appropriate HTTP status codes.
- Maintain consistent API response structures.
- Implement centralized error handling where appropriate.
- Handle database operations safely.
- Consider concurrency and transaction integrity.
- Implement graceful shutdown where applicable.
- Avoid blocking the Node.js event loop.

## Performance

- Consider time and space complexity.
- Avoid unnecessary network requests.
- Avoid unnecessary computations.
- Use caching only when justified.
- Consider memory usage.
- Measure before optimizing.
- Handle WebSocket reconnection and cleanup.
- Consider performance on low-end devices.

## Testing

- Use `node:test` for unit and integration tests and Playwright for browser journeys. Use isolated test databases and deterministic exchange fixtures.
- Run workspace tests under `apps/client/tests/` and `apps/server/tests/` with `npm test` after building from the root. Reserve `tests/e2e/` for cross-application journeys.
- For V1, run the relevant README commands once configured. Check lint, strict types and compilation before running compiled Node tests. Report skipped checks and their reasons.
- Write tests for important business logic.
- Test expected behavior and failure scenarios.
- Cover relevant edge cases.
- Test authentication and authorization boundaries.
- Avoid testing implementation details.
- Never weaken tests to make them pass.
- Add regression tests for bug fixes where practical.
- Keep tests deterministic and independent.

## Git

- Follow Conventional Commits.
- When creating a GitHub pull request, add the pull request author as an assignee, preserve any existing assignees and verify the assignment.
- Keep changes focused on the current task.
- Never overwrite unrelated user changes.
- Never force push without explicit approval.
- Never execute destructive Git commands without approval.
- Review the final diff.

## Documentation

- Keep documentation synchronized with implementation.
- Update README when setup instructions change.
- Document significant architectural decisions.
- Document new environment variables in `apps/server/.env.example`.
- Document API contracts when changed.

## Definition of Done

A task is complete when:

- Requirements are satisfied.
- Relevant edge cases are handled.
- Existing functionality is preserved.
- Relevant tests pass.
- Linting and build checks pass where configured.
- No unnecessary dependencies are introduced.
- No sensitive information is exposed.
- Changes have been reviewed.
- Relevant documentation is updated.
