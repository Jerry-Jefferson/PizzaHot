---
name: pinia-store
description: Create or change a Pinia store in the PizzaHot frontend (frontend/src/stores) using the setup-store syntax only — never options stores. Use when adding server state for a domain (catalog, cart, orders, users) or global client state (auth user, UI preferences), deciding whether state belongs in Pinia, a composable or a local ref, wiring fetches, polling and sign-out resets, or consuming a store from a view (storeToRefs).
---

# Pinia Store Skill

Decides where state lives and builds a setup store with fetch, mutation and reset actions, plus the view wiring that consumes it. Paths are relative to `frontend/`. For components, see `vue-component`.

## Workflow

1. Read `frontend/CLAUDE.md` (Structure: stores, helpers, `services/api`).
2. Decide where the state belongs (table below). Stop here if it isn't Pinia.
3. Write the store from the skeleton, following the patterns table.
4. Hand-write `$reset()`, register it, and add the store to `tests/unit/stores/all-stores-reset.spec.ts`.
5. Wire the view (below) and write the store spec (`unit-testing`).

## Does it belong in Pinia?

| State | Where |
|---|---|
| Server data for a domain; global client state (auth user, preferences) | **Pinia store** — data, a loading flag and an error per resource, one action per operation |
| UI concerns (toasts, navigation, confirm dialogs, form rules, route-query filters) | View or composable `use<Name>()` — never in a store |
| In-flight flag of a mutation | Component-local via `useAction(fn)` — never in a store |
| One component's UI state | Local `ref` |

No cache layer (no query keys, `useResource` or stale times). File `src/stores/<domain>.ts` (`my-orders.ts`), export `use<Domain>Store`, id = file name, one domain per store, types in `src/types/<domain>.types.ts`. Cross-store imports go only towards `auth`; `auth` imports no other store.

## Setup-store skeleton (server data)

```ts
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

- `ref` = state, `computed` = getters, functions = actions. Return **every** piece of state, or devtools, HMR and plugins miss it. Explicit return types. End with `if (import.meta.hot) { import.meta.hot.accept(acceptHMRUpdate(usePizzasStore, import.meta.hot)); }`.
- Naming: one resource → `items`/`isLoading`/`error`; several → prefix each (`page`/`isListLoading`/`listError`).
- **Bad:** options stores (`state: () => ({})`, `actions: {}`, `this`), `mapState`/`mapActions`, `const { page } = usePizzasStore()` (loses reactivity). **Good:** the skeleton above, `storeToRefs(store)` for state, `store.action()` for actions.

## Patterns (helpers in `src/stores/helpers/`)

| Concern | Rule |
|---|---|
| Fetch actions | `createLatestRequest({ isLoading, error }).run(request, commit)` resets the error, stores it on failure (never rethrows) and toggles loading. Don't clear data before fetching — the previous page stays on screen. Exception: two views sharing one slot with different inputs clear it when that input changes (`pizzas.fetchList`, `analytics.fetchPopularPizza`). |
| Late responses | Only the latest `run` commits; `cancel()` (in `$reset()` or on delete) drops late ones. For a follow-up write (load more), take `const isCurrent = request.guard()` before the `await`. Other writes after an `await` capture a `session` object that `$reset()` replaces (`cart.ts`, `ingredients.ts`). |
| Mutations | Plain `async` functions that update state and **rethrow**; no loading flags. Optimistic: snapshot, restore on error (per item when updates overlap), rethrow; refetch in `finally` when the server owns the final state. |
| De-duplication | Only for real overlap: one in-flight promise (`cart.refreshIfIdle`), `isLoaded` + in-flight promise (`ingredients.ensureLoaded`), or an in-flight `Set` (`users.ensureUsers`). |
| Counts | A failure that only hides a caption is logged, not stored: `createTotalLoader({ request, total, context, isLoading })` (`load-total.ts`); `fetchX` returns `countLoader.load()`, `$reset` calls `countLoader.cancel()`. |
| `$reset()` | Restore every ref, `cancel()` requests, clear timers, `registerStoreReset("<id>", $reset)`. `auth.setAuthenticatedUser` calls `resetAllStores()` when the user identity changes. |
| Text | No translated text in stores: keep raw `ApiError`s and enum values; views translate (`getErrorMessage`, `t(meta.labelKey)`). |

## Using a store from a view

```ts
const pizzasStore = usePizzasStore();
const { rows: pizzas, totalPages, isPending, hasLoadError, reload } = usePagedList({
  query: () => ({ page: page.value, limit: MENU_PAGE_SIZE, search: search.value }),
  fetch: pizzasStore.fetchList,
  page: () => pizzasStore.page,
  isLoading: () => pizzasStore.isListLoading,
  error: () => pizzasStore.listError,
});
pizzasStore.fetchCatalogTotal().catch(logError("Menu catalog total load"));
```

- **Lists:** `usePagedList` refetches when the query changes and returns `rows`/`total`/`totalPages`/`isPending`/`isLoaded`/`hasLoadError`/`isEmpty` and `reload`. Route query: `usePageQuery()` / `useSearchPageQuery()`.
- **Other fetches:** `watch(input, action, { immediate: true })` for reactive inputs; otherwise call the action in setup with `.catch(logError("<context>"))`, not in `onMounted` (one empty frame). Status flags: `useLoadState({ data, isLoading, error })`.
- **Mutations:** `const { run, isRunning } = useAction(store.action)`; `try { await run(...) } catch (error) { showError(error, "...") }`. `isRunning()` is a function. Per row: `useAction(action, { keyOf })` → `isRunning(key)`. Confirmed actions pass `errorSummary` to `confirmDanger`.
- **Polling:** `usePolling(action, () => (condition ? INTERVAL_MS : false), { immediate })` — skips hidden tabs, stops on unmount.
- Use stores in **views** and composables only; base/feature components stay dumb.

**Done when:** the store spec and the `all-stores-reset.spec.ts` entry exist, and `npm run type-check` and the full `npm test` pass.
