---
name: unit-testing
description: Write or change isolated unit tests in PizzaHot — backend (Jest, native ESM, backend/src/**/tests) services, RPC/event controllers, gateway clients, guards, pipes, libs; frontend (Vitest, frontend/tests/unit) utils, validators, API modules, Pinia stores, composables, dumb components. Enforces the shared AAA structure, naming, determinism and mock-boundary rules. Use after changing logic in backend/src or frontend/src. For multi-unit flows, see `integration-testing`.
---

# Unit Testing Skill

One unit, every collaborator faked at its boundary. Same rules on both stacks; only the runner differs.

## Shared rules

- **AAA:** each `it` reads Arrange → Act → Assert, separated by a blank line, no comments. One behaviour per test and at most one Act.
- **Naming:** `describe("<unit>")` → `describe("<method>")` → `it("<does X> when <Y>")`, in present tense from the caller's view — `"throws PIZZA_NOT_FOUND when the pizza does not exist"`, not `"test remove"`. Cases with the same shape use `it.each` with a `%s` in the name.
- **Deterministic:** fresh mocks and state in `beforeEach`; no shared mutable fixtures; fake timers with a fixed system time. No real network, DB, broker, SMTP, filesystem, randomness or sleeps. Every test passes alone and in any order.
- **Data:** small typed factories at the top of the file (`const pizza = (overrides: Partial<Pizza> = {}): Pizza => ({ ...defaults, ...overrides })`), with fixed ids and ISO dates.
- **Assert outcomes:** the return value, thrown error, state, rendered DOM, HTTP response, or the call at the outer boundary. Use `toEqual` for exact values, `toMatchObject` / `expect.objectContaining` for partial shapes, `rejects.toThrow(Type)` for errors, and `not.toHaveBeenCalled()` to prove nothing was written after a failure. No snapshots, no private internals.
- **Every branch:** the happy path, each error path, and edge inputs (empty, null, boundary values).
- **Failure reporting:** report the command, the pass/fail counts and the first failing assertion verbatim. Never weaken an assertion, add `.skip`/`.only`, or edit source code to go green. If the code is wrong, say so.
- Prettier style (double quotes, semicolons, width 100); no code comments.

## Backend — Jest (`cd backend`)

- Spec in the sibling `tests/` folder: `src/apps/catalog-service/pizzas/…` → `src/apps/catalog-service/tests/pizzas.service.spec.ts`.
- `import { describe, it, expect, jest, beforeEach } from "@jest/globals";` — globals aren't injected under ESM. Relative imports end in `.ts`.
- Build the unit with `new XService(repo, events, …)`. Use `Test.createTestingModule` only when DI wiring is what you're testing.
- **Mock:** repositories through their `I*Repository` interface, `ClientProxy` (`send`/`emit`), `IFileStorage`, `JwtService`, `ConfigService`, and `RmqContext`. **Keep real:** Zod schemas, `libs/price-calculation`, constants, and pure helpers.

```ts
type Repo = { [K in keyof IPizzasRepository]: jest.Mock<IPizzasRepository[K]> };
let repository: Repo;
let events: { emit: jest.Mock<(pattern: string, data: unknown) => unknown> };

beforeEach(() => {
  repository = { findById: jest.fn<IPizzasRepository["findById"]>(), /* every method */ } as Repo;
  events = { emit: jest.fn() };
  service = new PizzasService(repository, events as unknown as ClientProxy, images);
});

it("throws PIZZA_NOT_FOUND and emits nothing when the pizza does not exist", async () => {
  repository.findById.mockResolvedValue(null);

  await expect(service.remove("p1")).rejects.toMatchObject(
    domainError(HttpStatus.NOT_FOUND, ERROR_CODES.PIZZA_NOT_FOUND)
  );

  expect(events.emit).not.toHaveBeenCalled();
});
```

- **Services:** cover every public method — result, the `DomainException` status, `ERROR_CODES` entry and params (`domainError` from `libs/mocks/domain-error.mock.ts`), `EVENTS.*` emitted with the payload on success and not on failure, image cleanup, and `EVENTS.criticalError` on anomalies.
- **RPC/event controllers:** the payload is unwrapped and passed to the service, the reply shape is correct, and `channel.ack` is called on success or `nack(msg, false, false)` on failure.
- **Gateway clients:** `send` is called with the `RPC.*` constant and payload (stub it as `of(value)`); an RPC error maps to the right HTTP exception.
- **Guards:** use `createHttpExecutionContext` from `libs/mocks`.
- Commands: `npm test -- --testPathPattern="pizzas.service"` and `npm run test:cov` (90 stmts/lines, 85 funcs, 73 branches). Always run through the npm scripts, never `jest` directly.

## Frontend — Vitest (`cd frontend`)

- Spec under `tests/unit/` mirroring `src/`: `src/utils/format.ts` → `tests/unit/utils/format.spec.ts`. Never place specs in `src/`.
- Import `describe/it/expect/vi/beforeEach/afterEach` from `vitest` (no globals); import source via `@/`.
- **Mock:** the API modules `@/services/api/<domain>` with `vi.mock` + `vi.mocked(fn).mockResolvedValue(...)`, and `primevue/usetoast`. **Keep real:** Pinia, Vuelidate, utils and constants. Never mock axios or `fetch`.
- **API modules** (`src/services/api/*`): `vi.spyOn(apiClient, "get")`, assert the URL and params, and that the response is unwrapped. `vi.restoreAllMocks()` in `afterEach`.
- **Pinia stores** (`tests/unit/stores/<id>.spec.ts`): `setActivePinia(createPinia())` in `beforeEach`; act only through actions; assert state and getters. Cover:
  - fetch success, the loading flag while in flight, and an error stored in state with earlier data kept;
  - mutation errors re-thrown with state unchanged (or rolled back for optimistic updates);
  - out-of-order responses: a `deferred()` promise per request, resolved in reverse order — only the latest wins;
  - `resetAllStores()` clears the store, and a response arriving after `$reset()` is dropped.
  Keep every promise a test starts: settle it and `await` it before the test ends (no `void`).
- **i18n:** `tests/unit/setup.ts` installs the real English messages globally, so assert the English text users see. For a German check, mount with `createAppI18n("de")` in `global.plugins` (one smoke spec per area is enough). A store or composable that changes the locale gets `localStorage.clear()` in `beforeEach`.
- **Timers and polling:** `vi.useFakeTimers()` + `await vi.advanceTimersByTimeAsync(MS)`, `vi.useRealTimers()` in `afterEach`. For `usePolling`, also cover a hidden tab (`document.hidden`) and stopping on unmount. A store that schedules timers (e.g. `cart.placeOrder`) must be reset in `afterEach` (`resetAllStores()`) so the timer does not leak into the next test.
- **Dumb components:** `mount(Comp, { props, global: { plugins: [PrimeVue] } })`. Assert rendered text and `wrapper.emitted("event")`. Query by role, text, `aria-*` or `data-test` — never by `.p-*` classes.
- Commands: `npx vitest run tests/unit/utils/format.spec.ts` (one file), `npm test`, `npm run type-check`.

**Done when:** the new tests fail against broken code and pass against correct code, and the type-check (`npx tsc --noEmit` / `npm run type-check`) and the full `npm test` pass for the touched app. The post-edit hook already runs lint and related tests — it skips JSON and deleted files, so the full suite still matters; add `npm run lint` after shell edits, moves or deletions.
