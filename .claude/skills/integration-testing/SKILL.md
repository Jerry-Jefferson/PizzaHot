---
name: integration-testing
description: Write or change integration tests in PizzaHot that exercise several real units across a boundary — backend (Jest + @nestjs/testing + supertest, backend/test/*.e2e-spec.ts) HTTP → guards → pipes → gateway controller → client → RPC with the broker/DB/storage faked; frontend (Vitest, frontend/tests/unit/views) views and forms with real Pinia stores, router, PrimeVue and Vuelidate and the network mocked at the API modules. Use for new routes, auth/validation rules, or user flows. For isolated units, see `unit-testing`.
---

# Integration Testing Skill

Wire the real modules together and fake only what leaves the process.

## Shared rules

- **AAA:** each `it` reads Arrange → Act → Assert, separated by a blank line, no comments. One behaviour per test and at most one Act.
- **Naming:** `describe("<unit>")` → `describe("<method>")` → `it("<does X> when <Y>")`, in present tense from the caller's view — `"throws NotFoundException when the pizza does not exist"`, not `"test remove"`. Cases with the same shape use `it.each` with a `%s` in the name.
- **Deterministic:** fresh mocks and state in `beforeEach`; no shared mutable fixtures; fake timers with a fixed system time. No real network, DB, broker, SMTP, filesystem, randomness or sleeps. Every test passes alone and in any order.
- **Data:** small typed factories at the top of the file (`const pizza = (overrides: Partial<Pizza> = {}): Pizza => ({ ...defaults, ...overrides })`), with fixed ids and ISO dates.
- **Assert outcomes:** the return value, thrown error, state, rendered DOM, HTTP response, or the call at the outer boundary. Use `toEqual` for exact values, `toMatchObject` / `expect.objectContaining` for partial shapes, `rejects.toThrow(Type)` for errors, and `not.toHaveBeenCalled()` to prove nothing was written after a failure. No snapshots, no private internals.
- **Every branch:** the happy path, each error path, and edge inputs (empty, null, boundary values).
- **Failure reporting:** report the command, the pass/fail counts and the first failing assertion verbatim. Never weaken an assertion, add `.skip`/`.only`, or edit source code to go green. If the code is wrong, say so.
- Prettier style (double quotes, semicolons, width 100); no code comments.

## Boundary rules

| Keep real | Fake at the edge |
|---|---|
| Nest DI, global guards (`Throttler → JwtAuth → Permissions`), `ZodValidationPipe`, filters, interceptors, controllers, gateway clients, `rpc()` | RabbitMQ: override the `*_CLIENT` tokens from `libs/messaging/tokens.constant.ts` with `{ send, emit }` |
| Service + its real helpers (`price-calculation`, schemas) | PostgreSQL/Mongo: provide fake `I*Repository` objects by token; uploads: a fake `IFileStorage` |
| Vue views, child components, Pinia stores, router, Vuelidate, PrimeVue | Network: `vi.mock("@/services/api/<domain>")`; toasts: `primevue/usetoast` |

- One test = one user-visible flow. Assert what crosses the outer boundary (HTTP status and body, the RPC pattern and payload sent, rendered DOM, route, API call) — not internal calls between real units. Never mock axios or `fetch`.

## Backend — HTTP flows (`cd backend`)

- Files: `test/<feature>.e2e-spec.ts`; run with `npm run test:e2e`, never `jest` directly. Import from `@jest/globals`; relative imports end in `.ts`. CI provides only a `.env` — no broker or database.
- Build the app once in `beforeAll`, `app.close()` in `afterAll`, and `mockReset()` the stubs in `beforeEach`.

```ts
const catalog = { send: jest.fn<ClientProxy["send"]>(), emit: jest.fn() };
const moduleRef = await Test.createTestingModule({ imports: [GatewayModule] })
  .overrideProvider(CATALOG_CLIENT).useValue(catalog)
  .compile();
app = moduleRef.createNestApplication();
app.setGlobalPrefix("api");
await app.init();

it("returns the pizza from the catalog service for a guest", async () => {
  catalog.send.mockReturnValue(of(pizza()));

  const response = await request(app.getHttpServer()).get(`/api/pizzas/${PIZZA_ID}`);

  expect(response.status).toBe(200);
  expect(response.body).toMatchObject({ id: PIZZA_ID });
  expect(catalog.send).toHaveBeenCalledWith(RPC.catalog.pizzaFindById, expect.anything());
});
```

- **Auth:** sign tokens with `app.get(JwtService)` for `Role.USER` / `Role.ADMIN`. For every protected route, cover 401 (no token, a foreign token, malformed claims), 403 (wrong role) and the allowed role.
- **Validation:** an invalid body, query or uuid param returns 400 and `send` is **not** called.
- **Errors:** make `send` return `throwError(() => buildRpcErrorPayload(new NotFoundException("Pizza not found")))` (`libs/messaging/rpc-error.ts`) and assert the mapped status and message.
- **Service-side flows** (one service + its real collaborators): `Test.createTestingModule({ providers: [XService, { provide: X_REPOSITORY, useValue: repo }, …] })`; call the `@MessagePattern` controller and assert the reply, the repository writes and the events emitted.

## Frontend — view and form flows (`cd frontend`)

- Files: `tests/unit/views/<Name>View.spec.ts`; run with `npx vitest run tests/unit/views/CartView.spec.ts` or `npm test`.

```ts
async function setup(path = "/cart") {
  const pinia = createPinia();
  setActivePinia(pinia);
  useAuthStore().user = USER;
  const router = createRouter({ history: createMemoryHistory(), routes });
  await router.push(path);
  const wrapper = mount(CartView, {
    attachTo: document.body,
    global: { plugins: [pinia, router, PrimeVue] },
  });
  await flushPromises();
  return { wrapper, router };
}
```

- Arrange the API mocks **before** `setup()`. Act like a user (`setValue`, `trigger("click" | "submit")`, `router.push`), then `await flushPromises()`.
- Assert the outcome: the API was called with the form payload, the DOM shows the result or error text, the route changed, the store updated, the toast was shown.
- **Stores:** use a fresh Pinia per test (`setActivePinia(pinia)` before seeding, e.g. `usePizzasStore().page = …` to simulate an already-loaded list). Stores that schedule timers (order placement, polling) need `resetAllStores()` and `vi.useRealTimers()` in `afterEach`; drive polling with `vi.useFakeTimers()` + `advanceTimersByTimeAsync`.
- **Forms:** cover the invalid case (Vuelidate messages shown, API **not** called), a valid submit, and a server error (`mockRejectedValue` with the 4xx shape the interceptors produce → field or toast message).
- **Overlays** (`Dialog`, `Select`, `Toast`) teleport: query `document.body` and call `wrapper.unmount()` in `afterEach`. Debounce: `vi.useFakeTimers()`, restored in `afterEach`.
- Query by role, label, text or `data-test`; never by PrimeVue `.p-*` classes.

**Done when:** each new flow fails if any layer in it breaks, and `npx tsc --noEmit` + `npm run test:e2e` (backend) or `npm run type-check` + the full `npm test` (frontend) pass. The post-edit hook already runs lint and related tests; add `npm run lint` after shell edits, moves or deletions, which the hook doesn't see.
