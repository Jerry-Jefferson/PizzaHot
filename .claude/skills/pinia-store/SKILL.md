---
name: pinia-store
description: Create or change a Pinia store in the PizzaHot frontend (frontend/src/stores) using the setup-store syntax only — never options stores. Use when adding server state for a domain (catalog, cart, orders, users) or global client state (auth user, UI preferences), deciding whether state belongs in Pinia, a composable or a local ref, wiring fetches, polling and sign-out resets, or consuming a store from a view (storeToRefs).
---

# Pinia Store Skill

Paths are relative to `frontend/`. Follow the no-unnecessary-comments and no-`void` rules in the root `CLAUDE.md`. For components, see the `vue-component` skill.

## Does it belong in Pinia?

| State | Where |
|---|---|
| Server data for a domain (pizzas, cart, orders, users, analytics) | **Pinia store** `src/stores/<domain>.ts` — data, a loading flag and an error per resource, one action per operation |
| Global client state shared across routes (auth user, preferences) | **Pinia store** |
| UI concerns (toasts, navigation, confirm dialogs, form rules, route-query filters) | View or composable `use<Name>()` — never in a store |
| In-flight flag of a mutation | Component-local via `useAction(fn)` (`composables/common/useAction.ts`) — never in a store |
| One component's UI state | Local `ref` |

There is no cache layer: no query keys, no `useResource`, no stale times. HTTP goes only through `src/services/api/<resource>.ts`. File `src/stores/<domain>.ts` (`my-orders.ts`), export `use<Domain>Store` (`useMyOrdersStore`), id = file name (`"my-orders"`), one domain per store, types in `src/types/<domain>.types.ts`.

## Setup-store skeleton (server data)

```ts
import { acceptHMRUpdate, defineStore } from "pinia";
import { createLatestRequest } from "./helpers/latest-request";
import { registerStoreReset } from "./helpers/reset-stores";

export const usePizzasStore = defineStore("pizzas", () => {
  const page = ref<Paginated<Pizza> | null>(null);
  const isListLoading = ref(false);
  const listError = ref<unknown>(null);

  const listRequest = createLatestRequest({ isLoading: isListLoading, error: listError });

  function fetchList(query: PizzaListQuery): Promise<void> {
    return listRequest.run(
      () => pizzasApi.listPizzas(query),
      (result) => {
        page.value = result;
      }
    );
  }

  function $reset(): void {
    listRequest.cancel();
    page.value = null;
    listError.value = null;
  }

  registerStoreReset("pizzas", $reset);

  return { page, isListLoading, listError, fetchList, $reset };
});
```

- **Banned:** options stores (`state: () => ({})`, `getters: {}`, `actions: {}`), `this`, `mapState`/`mapActions`/`mapStores`.
- `ref` = state, `computed` = getters, functions = actions. Return **every** piece of state, otherwise devtools, HMR and plugins miss it. Explicit return types. End the file with `if (import.meta.hot) { import.meta.hot.accept(acceptHMRUpdate(usePizzasStore, import.meta.hot)); }`.

## Conventions

| Concern | Rule |
|---|---|
| Fetch actions | Run through `createLatestRequest({ isLoading, error })` (`stores/helpers/latest-request.ts`): `run(request, commit)` resets the error, stores it on failure (never rethrows) and toggles the loading flag. Keep data from an earlier success. Do **not** clear data before fetching — the previous page stays on screen while the next loads. Exception: when two views share one slot with different inputs (menu vs admin page size, dashboard vs analytics month), clear it when the input that identifies the view changes, so one view never shows the other's data (`pizzas.fetchList`, `analytics.fetchPopularPizza`). |
| Out-of-order responses | `createLatestRequest` handles them: only the latest `run` commits, and `cancel()` (in `$reset()`, or when the item is deleted) drops late responses and clears the loading flag. For a follow-up write tied to the current request (load more), take `const isCurrent = request.guard()` before the `await`. Never hand-roll `{}` tokens. |
| Mutation actions | Plain `async` functions that update state and **rethrow**, so views keep their `try`/`catch` + toast. No loading flags in stores. |
| Optimistic updates | Snapshot before the change, restore on error, rethrow; refetch afterwards (`finally`) when the server owns the final state. Restore per item when updates can overlap. |
| De-duplication | Only where two callers really overlap: reuse one in-flight promise (`cart.refreshIfIdle`, `adminOrders.fetchPendingCount`), an `isLoaded` flag plus the in-flight promise (`ingredients.ensureLoaded`) or an in-flight `Set` (`users.ensureUsers`). |
| Counts / secondary data | A failure that only hides a caption (catalog total, customers count) is logged inside the store, not exposed as state: `const countLoader = createTotalLoader({ request: () => api.list({ page: 1, limit: 1 }), total, context, isLoading })` (`stores/helpers/load-total.ts`), each count with its own `is<Name>Loading` flag; `fetchX` returns `countLoader.load()` (joins a request already in flight) and `$reset` calls `countLoader.cancel()` so a late response can't leak into the next session. |
| Naming | A store with one resource uses plain `items`/`isLoading`/`error`; a store with several prefixes each resource (`page`/`isListLoading`/`listError`, `selected`/`isSelectedLoading`/`selectedError`). |
| `$reset()` | Setup stores have none built in: hand-write it, restore every state ref, `cancel()` requests, clear timers, and call `registerStoreReset("<id>", $reset)` in setup. `auth.setAuthenticatedUser` calls `resetAllStores()` when the user identity changes (sign-out, 401, account deletion, user switch). `tests/unit/stores/all-stores-reset.spec.ts` checks every store; add new stores to it. |
| Session leaks | Writes after an `await` that `createLatestRequest` doesn't cover capture a `session` object that `$reset()` replaces (`stores/cart.ts`, `stores/ingredients.ts`). |
| Text | Stores hold no translated text: keep raw `ApiError`s in error state and enum values in data; views translate them (`getErrorMessage`, `t(meta.labelKey)`), so a language switch re-renders without a refetch. |
| Cross-store imports | Only towards `auth` (e.g. `cart` reads `auth.isAuthenticated`). `auth` imports no other store. |

## Using a store from a view

```ts
const pizzasStore = usePizzasStore();
const { catalogTotal } = storeToRefs(pizzasStore);

const { rows: pizzas, totalPages, isPending, hasLoadError, reload: loadPizzas } = usePagedList({
  query: () => ({ page: page.value, limit: MENU_PAGE_SIZE, search: search.value }),
  fetch: pizzasStore.fetchList,
  page: () => pizzasStore.page,
  isLoading: () => pizzasStore.isListLoading,
  error: () => pizzasStore.listError,
});
pizzasStore.fetchCatalogTotal().catch(logError("Menu catalog total load"));
```

- **Paginated lists:** `usePagedList` (`composables/common/usePagedList.ts`) fetches the query immediately and whenever it changes, derives `rows`/`total`/`totalPages`/`isPending`/`isLoaded`/`hasLoadError`/`isEmpty`, and returns `reload` for retry buttons, polling and refresh-after-mutation. Read store state through getters (`() => store.page`) — no `storeToRefs` renaming. Route query: `usePageQuery()` for `?page=`, `useSearchPageQuery()` for a debounced `?search=` plus page.
- **Other fetches:** `watch(input, action, { immediate: true })` for reactive inputs (a selected item, a month) — pass the action straight in, fetch actions never reject; otherwise call it in setup with `.catch(logError("<context>"))` (not `onMounted`, which renders one empty frame first). Views refetch on every mount. Status flags: `useLoadState({ data, isLoading, error })` → `isPending`/`isLoaded`/`hasLoadError`. Retry = call the action again.
- **Mutations:** `const { run, isRunning } = useAction(store.action)`; `try { await run(...) } catch (error) { showError(error, "...") }`. `isRunning()` is a function: call it in templates too. Per-row busy state: `useAction(store.action, { keyOf })` → `isRunning(key)` for one item, `isRunning()` for any, plus `runningKeys`. Confirmed actions pass `errorSummary` to `confirmDanger` for the toast title.
- **Polling:** `usePolling(action, () => (condition ? INTERVAL_MS : false), { immediate })` from `composables/common/usePolling.ts` — skips hidden tabs, stops when the component unmounts, and with `immediate: true` also polls once right away.
- Destructure state/getters with `storeToRefs()` (plain destructuring loses reactivity); call actions on the store. Use stores in **views** and composables only; base/feature components stay dumb (props in, emits out).

**Done when:** the store spec exists (`tests/unit/stores/<id>.spec.ts`, see `unit-testing`) and `npm run type-check` and the full `npm test` pass. The post-edit hook already runs lint and related tests; add `npm run lint` after shell edits, moves or deletions, which the hook doesn't see.
