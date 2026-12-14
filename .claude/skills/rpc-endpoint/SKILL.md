---
name: rpc-endpoint
description: Add or change a REST endpoint end-to-end in the PizzaHot backend — RPC pattern constant, Zod schema and DTO classes, the owning service's method and @MessagePattern handler, the api-gateway client method via rpc(), the gateway controller with validation, permissions and Swagger docs. Use when exposing a new operation over HTTP, adding an RPC between services, or changing an existing route's contract. For events, see `domain-event`.
---

# RPC Endpoint Skill

Paths are relative to `backend/src`; relative imports end in `.ts`. The flow is HTTP → gateway controller → `clients/<service>.client.ts` → RabbitMQ → `@MessagePattern` in the owning service. The gateway holds **no** domain logic. Promocodes are the reference implementation (`apps/promocode-service/`, `apps/api-gateway/controllers/promocodes/`).

## Build order

1. **Pattern** — add `RPC.<service>.<action>: "<service>.<entity>.<verb>"` in `libs/contracts/patterns.constant.ts` (snake_case verb, e.g. `"promocode.find_by_code"`). Never use a string literal anywhere else.
2. **Schema** — Zod 4 in `apps/<service>/<feature>.schema.ts` with an explicit message per rule (`z.string({ error: "Code must be a string" }).trim().min(1, { message: "..." })`). Business invariants that span fields go in `.refine`, which carries `params: { code: VALIDATION_ISSUE_CODES.<x> }` (`libs/contracts`, add an entry when needed) so the frontend can translate it; built-in checks are coded by `ZodValidationPipe`.
3. **DTOs** — `apps/<service>/dto/<action>-<entity>.dto.ts`: a class with `@ApiProperty({ example, description })` per field (for Swagger). Responses go in `<entity>-response.dto.ts` with `static fromEntity()` / `fromEntities()` — never return an entity.
4. **Service** — a method on `<Entity>Service` with the domain logic. Throw `new DomainException(HttpStatus.NOT_FOUND, ERROR_CODES.PIZZA_NOT_FOUND, "Pizza not found", { pizzaId })` (`libs/errors`, codes in `libs/contracts/error-codes.constant.ts` — add one when none fits); never a bare Nest exception with English-only text. Dynamic values go in `params` as well as the message. `RpcExceptionFilter` carries code and params to the gateway. Every new `ERROR_CODES` or `VALIDATION_ISSUE_CODES` entry needs its translation in `frontend/src/locales/{en,de}/errors.json` (`errors.api.<camelCaseCode>`) or `validation.json` (the issue code itself) in the same change; until then users see the English `message`. A success reply that carries text gets a `SUCCESS_CODES` entry too. Coerce numeric columns (`Number(row.discount)`).
5. **Handler** — in the service's controller, thin and typed:

```ts
@MessagePattern(RPC.promocode.findById)
findById(@Payload() payload: { id: string }): Promise<PromocodeResponseDto> {
  return this.promocodes.getById(payload.id);
}
```

   Wrap multiple arguments in an object (`{ id, dto }`); void operations return `{ ok: true }`.
6. **Client** — a method on `apps/api-gateway/clients/<service>.client.ts`; import DTO types from the owning service:

```ts
findById(id: string): Promise<PromocodeResponseDto> {
  return rpc(this.client, RPC.promocode.findById, { id });
}
```

7. **Controller** — `apps/api-gateway/controllers/<feature>/<feature>.controller.ts`:

```ts
@Put(":id")
@Can(Permission.PROMOCODE_WRITE)
@ApiUpdatePromocode()
async update(
  @Param("id", ParseUUIDPipe) id: string,
  @Body(new ZodValidationPipe(updatePromocodeSchema)) dto: UpdatePromocodeDto
): Promise<PromocodeResponseDto> {
  return this.promocodesService.update(id, dto);
}
```

   - Validate every body and query with `ZodValidationPipe`, and every id with `ParseUUIDPipe`. Lists take `paginationSchema` and return `PaginatedResult<T>` (`libs/pagination`).
   - Routes are protected by default. Add `@Public()` for guests, or `@Can(Permission.X)` for restricted routes (add new permissions to `Permission` + `ROLE_PERMISSIONS` in `libs/auth/permission.constant.ts`). Take the acting user from `@CurrentUser() user: JwtPayload`, **never** from the body.
   - Status: `@HttpCode(HttpStatus.NO_CONTENT)` for deletes; `PUT` replaces the whole resource, `PATCH` amends it.
   - Register a new controller or client in `apps/api-gateway/gateway.module.ts`.
8. **Docs** — `<feature>.api-docs.ts` next to the controller exports `Api<Action><Entity> = () => applyDecorators(...)` with `ApiOperation`, `ApiParam`/`ApiBody`, and the helpers from `libs/swagger` (`ApiCreated`, `ApiUpdated`, `ApiDeleted`, `ApiNotFound`, `ApiAuth`, `ApiAdminOnly`, `ApiOwnerOnly`, `ApiPaginationQuery`). List every 4xx the route can return.

## Rules

- One RPC per HTTP call where possible; cross-service reads that the owning service needs go through its own client, not the gateway.
- Changing an existing pattern's payload or reply changes a contract: update every `send` caller and consumer in the same change.
- RPC calls time out after `RPC_TIMEOUT_MS`; long work belongs in an event (`domain-event`), not a blocking RPC.

## Tests

- Unit (`unit-testing`): the service method (every branch and error code — `rejects.toMatchObject(domainError(status, code, params?))` from `libs/mocks`), the handler (payload unwrapped, reply shape), and the client (`send` called with the `RPC.*` constant).
- Integration (`integration-testing`): `test/<feature>.e2e-spec.ts` — 401/403/allowed role, 400 without `send` on an invalid body, and the success path with the client stubbed.

**Done when:** in `backend/`, `npx tsc --noEmit`, the full `npm test` and `npm run test:e2e` pass (the post-edit hook already runs lint and related tests; add `npm run lint` after shell edits, moves or deletions), and the route appears with its schemas at `http://localhost:3000/api-docs`.
