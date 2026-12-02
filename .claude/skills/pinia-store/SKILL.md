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

There is no cache layer: no query keys, no `useResource`, no stale times. HTTP goes only through `src/services/api/<resource>.ts`.

## Location & naming

- File `src/stores/<domain>.ts` (`my-orders.ts`), export `use<Domain>Store` (`useMyOrdersStore`), id = file name (`"my-orders"`). One domain per store; types in `src/types/<domain>.types.ts`.

## Setup-store skeleton (server data)

```ts
import { acceptHMRUpdate, defineStore } from "pinia";
import { ref } from "vue";

import * as pizzasApi from "@/services/api/pizzas";
import type { Paginated } from "@/types/pagination.types";
import type { Pizza, PizzaListQuery } from "@/types/pizza.types";

import { registerStoreReset } from "./reset-stores";

export const usePizzasStore = defineStore("pizzas", () => {
  const page = ref<Paginated<Pizza> | null>(null);
  const isListLoading = ref(false);
  const listError = ref<unknown>(null);

  let latestListRequest: object | null = null;

  async function fetchList(query: PizzaListQuery): Promise<void> {
    const request = {};
    latestListRequest = request;
    // Paging and searching outpace responses; only the latest request may write state.
    const isLatest = (): boolean => request === latestListRequest;
    isListLoading.value = true;
    listError.value = null;
    try {
      const result = await pizzasApi.listPizzas(query);
      if (isLatest()) {
        page.value = result;
      }
    } catch (error) {
      if (isLatest()) {
        listError.value = error;
      }
    } finally {
      if (isLatest()) {
        isListLoading.value = false;
      }
    }
  }

  function $reset(): void {
    latestListRequest = null;
    page.value = null;
    isListLoading.value = false;
    listError.value = null;
  }

  registerStoreReset("pizzas", $reset);

  return { page, isListLoading, listError, fetchList, $reset };
});

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(usePizzasStore, import.meta.hot));
}
```

- **Banned:** options stores (`state: () => ({})`, `getters: {}`, `actions: {}`), `this`, `mapState`/`mapActions`/`mapStores`.
- `ref` = state, `computed` = getters, functions = actions. Return **every** piece of state, otherwise devtools, HMR and plugins miss it. Explicit return types.

## Conventions

| Concern | Rule |
|---|---|
| Fetch actions | Reset the error at the start, store it in `catch`, never rethrow. Keep data from an earlier success. Do **not** clear data before fetching — the previous page stays on screen while the next loads. |
| Out-of-order responses | Parameterized fetches (lists, the selected item, a month) take a fresh `{}` token per call and write state only while it is still the latest (see skeleton). `$reset()` nulls the token so late responses are dropped. |
| Mutation actions | Plain `async` functions that update state and **rethrow**, so views keep their `try`/`catch` + toast. No loading flags in stores. |
| Optimistic updates | Snapshot before the change, restore on error, rethrow; refetch afterwards (`finally`) when the server owns the final state. Restore per item when updates can overlap. |
| De-duplication | Only where two callers really overlap: reuse one in-flight promise (`cart.ensureLoaded`, `adminOrders.fetchPendingCount`), an `isLoaded` flag (`ingredients.ensureLoaded`) or an in-flight `Set` (`users.ensureUsers`). |
| Counts / secondary data | A failure that only hides a caption (catalog total, customers count) is logged with `logError(...)` inside the store, not exposed as state. |
| Cross-store imports | Only towards `auth` (e.g. `cart` reads `auth.isAuthenticated`). `auth` imports no other store. |

## Resetting on sign-out and user switch

- Every server store hand-writes `$reset()` (setup stores have no built-in one) and calls `registerStoreReset("<id>", $reset)` from `./reset-stores` in its setup function.
- `auth.setAuthenticatedUser` calls `resetAllStores()` when the user identity changes (sign-out, 401 via the interceptors, account deletion, user switch).
- Actions that write after an `await` must not leak into the next session: guard with the request token, or capture a `session` object that `$reset()` replaces (see `stores/cart.ts`). Clear pending timers in `$reset()`.

## Using a store from a view

```ts
const pizzasStore = usePizzasStore();
const { page: pizzaPage, isListLoading, listError } = storeToRefs(pizzasStore);

function loadPizzas(): Promise<void> {
  return pizzasStore.fetchList({ page: page.value, search: search.value });
}

watch([page, search], loadPizzas, { immediate: true });
pizzasStore.fetchCatalogTotal().catch(logError("Menu catalog total load"));

const isPending = computed(() => isListLoading.value && pizzaPage.value === null);
const hasLoadError = computed(() => listError.value !== null && pizzaPage.value === null);
```

- **Trigger fetches from the view:** `watch(input, action, { immediate: true })` for reactive inputs; otherwise call the action in setup with `.catch(logError("<context>"))` (not `onMounted`, which renders one empty frame first). Views refetch on every mount.
- **Status flags are local `computed`s**, written only where the template needs them: pending = `isLoading && data === null`, error = `error !== null && data === null`, retry = call the action again.
- **Mutations:** `const { run, isRunning } = useAction(store.action)`; `try { await run(...) } catch (error) { showError(error, "...") }`.
- **Polling:** `usePolling(action, () => (condition ? INTERVAL_MS : false))` from `composables/common/usePolling.ts` — skips hidden tabs and stops when the component unmounts.
- Destructure state/getters with `storeToRefs()` (plain destructuring loses reactivity); call actions on the store. Use stores in **views** and composables only; base/feature components stay dumb (props in, emits out).

**Done when:** `npm run lint:fix`, `npm run type-check` and the store spec (`tests/unit/stores/<id>.spec.ts`, see `unit-testing`) pass.
