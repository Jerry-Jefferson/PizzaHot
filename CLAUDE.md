# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Repository layout

Monorepo with two independent npm projects — there is **no root `package.json`**, so every `npm`/`npx`/`docker compose` command must run from inside `backend/` or `frontend/`.

- `backend/` — NestJS 11 microservices (ESM, RabbitMQ, PostgreSQL, MongoDB). Has its own `CLAUDE.md`; setup and launch for humans are in the root `README.md`.
- `frontend/` — Vue 3 + Vite SPA. Has its own `CLAUDE.md`. Talks to the API gateway through the Vite dev proxy.
- `.github/workflows/` — `ci.yml` is backend CI (triggers on `backend/**`), `frontend-ci.yml` is frontend CI (triggers on `frontend/**`). Steps are listed in each app's `CLAUDE.md`.
- `.claude/` — after every Write/Edit, `hooks/post-edit-check.mjs` runs lint (with `--fix`) for whichever app the edited file is in (`backend/` or `frontend/`; other paths are skipped) plus only the unit tests that depend on that file (`jest --findRelatedTests` / `vitest related`; skipped for non-code files or when the runner isn't installed) and reports failures back with exit code 2. It doesn't see shell edits, moves or deletions and never runs the full suite, so finish every change with the app's type-check and full `npm test`, plus `npm run lint` after shell edits, moves or deletions. It is wired in `.claude/settings.json` via `$CLAUDE_PROJECT_DIR`, so it works from any working directory. Skills: `code-review`, `rpc-endpoint`, `domain-event` (backend); `vue-component`, `pinia-store` (frontend); `unit-testing`, `integration-testing` (both).
- `.mcp.json` — read-only DB access for Claude to every service database; details in `backend/CLAUDE.md`.

Both projects share one Prettier style: double quotes, semicolons, width 100 (`frontend/.prettierrc` mirrors `backend/.prettierrc`).

## Code Comments

- **Do not write code comments** (in either English or Russian) if the code is self-explanatory.
- Code must be self-documenting: use clear and descriptive names for variables, functions, and components.
- Exception: complex algorithms, business logic with non-obvious constraints, or bug workarounds where explanations are strictly necessary.

## Promises

- **Never use the `void` operator to discard a function call's result** (e.g. `void store.fetchX()`, `void tick()`). It silences `no-floating-promises` without handling the rejection.
- Fire-and-forget calls attach explicit error handling instead: `.catch(logError("<context>"))` in the frontend (`src/utils/logger.ts`); in the backend, catch and log through the service's logger.
- In tests, keep the pending promise in a variable, settle it, and `await` it before the test ends.
