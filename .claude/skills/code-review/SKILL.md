---
name: code-review
description: Review a file, diff or branch in the PizzaHot backend (backend/src, NestJS microservices over RabbitMQ) for bugs and project conventions — ESM imports, contracts, thin gateway, service-layer errors and logging, events, repositories, Zod validation, pagination, uploads, auth permissions, Swagger, typing. Use when asked to review backend code or a PR touching backend/, or before committing backend changes. For tests, see the `unit-testing` and `integration-testing` skills; for building endpoints and events, `rpc-endpoint` and `domain-event`.
---

# Code Review Skill

Paths are relative to `backend/src`. Work through the checklist top to bottom and report only real findings. Follow the no-unnecessary-comments rule in `CLAUDE.md` and flag comments that restate the code.

## Imports & contracts

- Relative imports end in `.ts` (`import { X } from "./x.ts"`); no path aliases, no `require()`.
- RPC patterns come from `RPC.<service>.<action>` and event names from `EVENTS.*` in `libs/contracts/patterns.constant.ts` — **never** string literals.
- New event payloads are typed in `libs/contracts/events.types.ts`, not inline.

## Gateway (`apps/api-gateway/`)

- Controllers are thin: validate input, call a `clients/<service>.client.ts` method, return. **No domain logic.**
- Clients call `rpc<T>(client, RPC.x.y, data)` from `libs/messaging/rpc.util.ts` (applies `RPC_TIMEOUT_MS` and maps RPC errors to HTTP) — no raw `client.send()` / `firstValueFrom` in controllers.
- Guards stay global in `gateway.module.ts`, order `ThrottlerGuard → JwtAuthGuard → PermissionsGuard`.
- Every route has docs in the neighbouring `*.api-docs.ts`; responses are `*-response.dto.ts` classes, never entities.

## Auth & permissions

- Routes are protected by default; public ones use `@Public()`.
- Restricted routes use `@Can(Permission.X)` (`libs/auth/permission.constant.ts`); new permissions are added to `ROLE_PERMISSIONS`.
- The acting user comes from `@CurrentUser()` (JWT payload) — **never** from the body or query.

## Services (`apps/<service>/`)

- Domain logic lives in the service, not in the `@MessagePattern` controller or the repository.
- Throw `DomainException(status, ERROR_CODES.X, message, params?)` (`libs/errors`) — never a bare `Error` or a bare Nest exception with English-only text. A new failure gets a new `ERROR_CODES` entry; dynamic values (ids, limits) go in `params`, not only in the message. `RpcExceptionFilter` carries code and params to the gateway. Flag a new code without `errors.api.*` / `validation.*` translations in both frontend locales.
- User emails (`apps/notification-service/templates`) take their text from `templates/i18n/{en,de}.ts`, never inline English, and the event that triggers one carries the recipient's `locale`.
- `private readonly logger = new Logger(XService.name)`; no `console.*`.
- `events.emit(...)` is fire-and-forget and wrapped in `try/catch` + `logger.error`, so a broken broker never fails the main operation.
- Unrecoverable anomalies (missing image, broken invariant) emit `EVENTS.criticalError`.
- New services bootstrap with `bootstrapService(Module, QUEUE.x)`; clients via `MessagingModule.register([...])`.

## Persistence

- Services depend on the `I<Name>Repository` interface from `<feature>.types.ts`, injected by token — not the TypeORM class.
- PostgreSQL via TypeORM everywhere; MongoDB only in `log-service`.
- Schema changes in `identity-service` need a migration in `migrations/`; other services rely on `synchronize` (off in production) — check the change is safe.
- Numeric columns that may come back as strings are coerced (`Number(pizza.price)`); prices go through `libs/price-calculation`.

## Validation & pagination

- Input is validated by a Zod 4 schema + `ZodValidationPipe` (`libs/validation`); schemas live in `apps/<service>/<feature>.schema.ts`, DTO classes in `apps/<service>/dto/`, and the gateway imports both from the owning service. Every custom `.refine` carries `params: { code: VALIDATION_ISSUE_CODES.<x> }` (plus any values, e.g. `max`); without it the issue degrades to `validation.invalid`.
- No manual shape checks in services — that's the pipe's job.
- List endpoints accept `paginationSchema` and return `PaginatedResult<T>` / `PaginatedResponseDto<T>` from `libs/pagination`.

## Uploads

- Multer config, `FileValidationPipe` and the `IFileStorage` service come from `libs/upload` — nothing configured inline.
- Replaced or deleted images are removed; if the old file was already missing, emit `EVENTS.criticalError`.
- Clean up the uploaded file when the DB write fails or the entity isn't found, so no orphans remain.

## TypeScript & tests

- No `any`; use `unknown` and narrow. `as unknown as X` only in tests.
- Explicit return types on public methods; no floating promises.
- Changed behaviour has unit tests in the sibling `tests/` folder; coverage thresholds (90/90/85/73) still pass.

## Report format

For each finding give `path:line`, what is wrong, why it matters here, and the fix. Group by severity:

- **🔴 Critical** — bugs, security holes, data loss, broken contracts between services.
- **🟡 Warning** — convention violations, missing tests or docs, maintainability.
- **🟢 Suggestion** — optional style or readability improvements.

If nothing is wrong in a section, skip it — don't pad the report.

**Done when:** every finding is cited. If code changed, the post-edit hook already runs lint and related tests; finish in `backend/` with `npx tsc --noEmit` and the full `npm test` (plus `npm run lint` after shell edits, moves or deletions, which the hook doesn't see).
