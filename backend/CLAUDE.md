# Backend — CLAUDE.md

NestJS 11 microservices (ESM, RabbitMQ, PostgreSQL, MongoDB). Run every command from `backend/`.

## Commands

```bash
npm run build                                  # nest build → dist/apps/<app>/main.js for every app
npm run lint                                   # eslint src test --fix (CI runs without --fix, --max-warnings=0)
npx tsc --noEmit                               # type-check, as CI does
npm test                                       # all unit tests (Jest, native ESM)
npm test -- --testPathPattern="pizzas.service" # single test file
npm test -- -t "creates a pizza"               # single test by name
npm run test:cov                               # coverage; thresholds enforced (90 stmts/lines, 85 funcs, 73 branches)
npm run test:e2e                               # test/ with test/jest-e2e.json
npm run migration:run                          # identity-service migrations; runs dist/, so build first
npm run migration:revert                       # revert the last identity-service migration
npm run media:sync -- --dry-run                # uploads/ -> SeaweedFS bucket (drop --dry-run to copy; --direction=down to copy back)

docker compose up -d pgdb mongodb rabbitmq mailhog seaweedfs   # infra only, for local dev
docker compose up --build -d                          # full stack
node dist/apps/<app>/main.js                          # run one built service (what the Dockerfile does)
npx nest start --watch --entryFile apps/<app>/main    # run one service in watch mode
```

- Always run tests through the `npm` scripts: they pass `--experimental-vm-modules`; invoking `jest` directly breaks ESM.
- `nest-cli.json` has no `projects`, so `nest start <app-name>` does **not** select an app — use `--entryFile` as above.
- `scripts/**/*.ts` run straight from source (`node --experimental-strip-types`) and are excluded in `tsconfig.build.json`; compiling them would move every app to `dist/src/apps/…` and break the Docker `CMD`.
- Services read `.env` from the working directory (`ConfigModule.forRoot`), so run them from `backend/`. Copy `.env.example` first.
- With RabbitMQ unreachable, services hang at startup **without printing anything** (`bufferLogs: true` holds logs until init completes). Start infra first.
- Swagger is served at `http://localhost:3000/api-docs` (the README's `/api/docs` is wrong); REST routes are under the `/api` prefix.

## CI

`.github/workflows/ci.yml` (`working-directory: backend`, triggers on `backend/**`): eslint `--max-warnings=0`, `tsc --noEmit`, build, unit tests with coverage, e2e.

## Database access for Claude (MCP)

`.mcp.json` (repo root) gives read-only DB access: `postgres` (the shared `POSTGRES_DB` database, one schema per service, Postgres MCP Pro in Docker, `--access-mode=restricted`) and `mongodb` (log-service data, `mongodb-mcp-server --readOnly`). All go through `.claude/mcp/launch.mjs`, which reads credentials from `backend/.env`; start the infra with `docker compose up -d pgdb mongodb` first.

## Architecture

Nine apps in `src/apps/*` (each with its own `main.ts`, built into one `dist/`, one Docker image parameterised by `APP_NAME`) plus shared code in `src/libs/*`. Services never call each other over HTTP; everything goes through RabbitMQ.

- **Request path:** HTTP → `api-gateway` controller (`controllers/<feature>/`) → gateway client (`clients/<service>.client.ts`) → `rpc()` from `libs/messaging/rpc.util.ts` (`client.send` + `RPC_TIMEOUT_MS` timeout, RPC errors mapped back to HTTP exceptions) → owning service's `@MessagePattern` handler. The gateway holds no domain logic.
- **Events:** services `emit` fire-and-forget events to the `pizzahot.events` topic exchange; consumers use `@EventPattern` (notification, analytics, log, cart, catalog, order, promocode all consume some). Each service listens on its own durable queue (`QUEUE` in `libs/messaging/rmq.config.ts`) with manual ack (`RpcAckInterceptor`).
- **Contracts:** every RPC pattern and event name is a constant in `libs/contracts/patterns.constant.ts` (`RPC.<service>.<action>`, `EVENTS.*`); event payload types are in `events.types.ts`. Never hardcode pattern strings.
- **Service bootstrap:** non-gateway services call `bootstrapService(Module, QUEUE.x)` from `libs/messaging/bootstrap.ts`, which installs `RpcExceptionFilter` and `RpcAckInterceptor`. Clients are registered via `MessagingModule.register([...TOKENS])`.
- **Auth:** global guards in `gateway.module.ts`, in order `ThrottlerGuard → JwtAuthGuard → PermissionsGuard`. Routes are protected by default; opt out with `@Public()`. JWT is read from the auth cookie first, then the `Authorization: Bearer` header. Authorization is permission-based (`@Can(...)`, `libs/auth/permission.constant.ts`), with role→permission mapping there.
- **Logging:** `RmqLoggerService` extends `ConsoleLogger` and also publishes each log as an `EVENTS.logWritten` event; `log-service` stores them in MongoDB (the only Mongo user). All other services use PostgreSQL via TypeORM: one shared database (`POSTGRES_DB`) with one schema per service (`SERVICE_SCHEMA` in `libs/database/schemas.constant.ts`: identity, catalog, cart, ordering, promocode, analytics). `typeOrmConfig(schema, entities)` sets both the TypeORM `schema` and the connection `search_path`, so never qualify or join into another service's schema. Schemas and the shared `uuid-ossp` extension (in `public`) come from `scripts/postgres/create-schemas.sql`. Only `identity-service` has migrations (`data-source.ts`, `migrate.ts`, `migrations/`).
- **Localization:** the API sends English `message`s for logs and Swagger, plus a stable `code` (`ERROR_CODES`, `SUCCESS_CODES`, `VALIDATION_ISSUE_CODES` in `libs/contracts`) that the frontend translates. User emails are localized: `users.locale` (`SUPPORTED_LOCALES` in `libs/contracts`, set at sign-up and via `PATCH /users/me/locale`) travels in the triggering event, and `notification-service/templates/i18n/{en,de}.ts` hold the text. The admin critical-error email stays English.
- **Validation:** Zod 4 schemas with `ZodValidationPipe` (`libs/validation`). DTOs live in the owning service (`src/apps/<service>/<feature>/dto/`) and the gateway imports their types from there.
- **Cross-cutting libs:** `database` (TypeORM config shared by the Postgres services), `logging` (also `CriticalErrorFilter` and the gateway's `HttpLoggingInterceptor`), `price-calculation` (shared pricing for cart/catalog/order), `pagination`, `upload` (generic public files: type registry `FILE_TYPES` and per-category `FILE_POLICIES` in `upload.constant.ts`, helpers (magic-byte matchers, MIME lookups, object keys) in `upload.util.ts` — a new type or category is a registry/policy entry plus an endpoint using `fileMulterOptions(category)` and `new FileValidationPipe(category)`; Multer `memoryStorage` + magic-byte check, then `S3FileStorage` saves to the SeaweedFS bucket from `S3_*` env; the gateway streams `/uploads/*` from the bucket; DB columns keep `/uploads/<category>/<uuid>.<ext>` and the object key is that path without `/uploads/`), `swagger` (doc decorators; gateway docs live in `*.api-docs.ts` next to each controller), `mocks` (shared Jest mocks).

## Conventions

- Native ESM (`"type": "module"`, `rewriteRelativeImportExtensions`): relative imports **must** include the `.ts` extension (`import { X } from "./x.ts"`). No path aliases — imports are relative.
- Unit tests live in a `tests/` subfolder next to the code (`src/apps/<app>/tests/*.spec.ts`, `src/libs/<lib>/tests/*.spec.ts`), import from `@jest/globals`, and mock repositories/clients with typed `jest.fn<...>()`. See the `unit-testing` and `integration-testing` skills.
- Coverage excludes `main.ts`, `*.module.ts`, `*.entity.ts`, `*.repository.ts`, `*.types.ts`, `*.constant.ts`, `*.api-docs.ts`, `dto/**` (except `*-response.dto.ts`) — see `jest.collectCoverageFrom` in `package.json`.
- Adding a feature end-to-end: pattern constant in `contracts` → handler in the owning service → method on the gateway `*.client.ts` → gateway controller + `*.api-docs.ts` → tests.

## Skills

`rpc-endpoint` (new/changed REST endpoint or RPC), `domain-event` (publish/consume events), `code-review`, `unit-testing`, `integration-testing`.
