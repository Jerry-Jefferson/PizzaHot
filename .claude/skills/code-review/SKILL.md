---
name: code-review
description: Review a file, diff or branch in the PizzaHot backend (backend/src, NestJS microservices over RabbitMQ) for bugs and project conventions — contracts, thin gateway, auth, service-layer errors and logging, events, repositories, Zod validation, pagination, uploads, typing. Use when asked to review backend code or a PR touching backend/, or before committing backend changes. Backend only. For tests, see `unit-testing` and `integration-testing`; for building endpoints and events, `rpc-endpoint` and `domain-event`.
---

# Code Review Skill

Finds real bugs and convention breaks in backend changes and reports them as cited findings grouped by severity. Paths are relative to `backend/src`.

## Workflow

1. Read `backend/CLAUDE.md`: every Architecture and Conventions bullet there is part of this checklist, alongside the one below.
2. Get the scope: the named files, or `git diff master...HEAD -- backend/` for a branch. Read each changed file in full, plus the contract, client or service it calls.
3. Check the change against both lists and confirm each suspicion in the code before reporting it.
4. Report in the format below.

## Checklist

- **Contracts:** new event payloads are typed in `libs/contracts/events.types.ts`, not inline.
- **Gateway:** clients call `rpc<T>(client, RPC.x.y, data)` — no raw `client.send()` / `firstValueFrom` in controllers. Every route has docs in the neighbouring `*.api-docs.ts`; responses are `*-response.dto.ts` classes, never entities.
- **Auth:** restricted routes use `@Can(Permission.X)`; new permissions are added to `ROLE_PERMISSIONS`. The acting user comes from `@CurrentUser()` — **never** from the body or query.
- **Services:**
  - Domain logic lives in the service, not in the `@MessagePattern` controller or the repository.
  - Throw `DomainException(status, ERROR_CODES.X, message, params?)` (`libs/errors`) — never a bare `Error` or a Nest exception with English-only text. A new failure gets a new `ERROR_CODES` entry; dynamic values go in `params`, not only in the message. Flag a new code without `errors.api.*` / `validation.*` translations in both frontend locales.
  - User emails (`apps/notification-service/templates`) take their text from `templates/i18n/{en,de}.ts`, never inline English; the triggering event carries the recipient's `locale`.
  - `private readonly logger = new Logger(XService.name)`; no `console.*`.
  - `events.emit(...)` is wrapped in `try/catch` + `logger.error`; unrecoverable anomalies emit `EVENTS.criticalError` (`domain-event`).
- **Persistence:**
  - Services depend on the `I<Name>Repository` interface from `<feature>.types.ts`, injected by token — not the TypeORM class.
  - Schema changes in `identity-service` need a migration; elsewhere they rely on `synchronize` (off in production) — check the change is safe.
  - Numeric columns that may come back as strings are coerced (`Number(pizza.price)`); prices go through `libs/price-calculation`.
- **Validation & pagination:** schemas live in `apps/<service>/<feature>.schema.ts`, DTO classes in `apps/<service>/dto/`. Every custom `.refine` carries `params: { code: VALIDATION_ISSUE_CODES.<x> }`; without it the issue degrades to `validation.invalid`. No manual shape checks in services — that's the pipe's job. List endpoints accept `paginationSchema` and return `PaginatedResult<T>` / `PaginatedResponseDto<T>`.
- **Uploads:**
  - Multer config, `FileValidationPipe` and the `IFileStorage` service come from `libs/upload` — nothing configured inline.
  - Replaced or deleted images are removed; if the old file was already missing, emit `EVENTS.criticalError`.
  - The uploaded file is cleaned up when the DB write fails or the entity isn't found, so no orphans remain.
- **TypeScript & tests:** no `any` (use `unknown` and narrow); `as unknown as X` only in tests. Explicit return types on public methods; no floating promises. Changed behaviour has unit tests.

## Report format

For each finding give `path:line`, what is wrong, why it matters here, and the fix. Group by severity and skip empty groups:

- **🔴 Critical** — bugs, security holes, data loss, broken contracts between services.
- **🟡 Warning** — convention violations, missing tests or docs, maintainability.
- **🟢 Suggestion** — optional style or readability improvements.

Example:

```md
### 🔴 Critical
- `apps/api-gateway/controllers/orders/orders.controller.ts:42` — `userId` is read from the body, so any
  signed-in user can act for another. Take it from `@CurrentUser() user: JwtPayload`.

### 🟡 Warning
- `apps/catalog-service/pizzas/pizzas.service.ts:88` — `throw new NotFoundException("Pizza not found")`
  has no code, so the frontend can't translate it. Throw
  `DomainException(HttpStatus.NOT_FOUND, ERROR_CODES.PIZZA_NOT_FOUND, "Pizza not found", { pizzaId })`.
```

**Done when:** every finding is confirmed and cited with `path:line` and a fix. If you changed code, `npx tsc --noEmit` and the full `npm test` pass in `backend/`.
