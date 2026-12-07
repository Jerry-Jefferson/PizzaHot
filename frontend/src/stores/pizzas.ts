import { acceptHMRUpdate, defineStore } from "pinia";
import { ref } from "vue";

import * as pizzasApi from "@/services/api/pizzas";
import type { Paginated } from "@/types/pagination.types";
import type { Pizza, PizzaListQuery, PizzaPayload } from "@/types/pizza.types";
import { MENU_PAGE_SIZE } from "@/utils/constants/pizza.constants";

import { createLatestRequest } from "./helpers/latest-request";
import { createTotalLoader } from "./helpers/load-total";
import { registerStoreReset } from "./helpers/reset-stores";

function normalizeListQuery(query: PizzaListQuery): Required<PizzaListQuery> {
  return {
    page: query.page ?? 1,
    limit: query.limit ?? MENU_PAGE_SIZE,
    search: query.search?.trim() ?? "",
  };
}

export const usePizzasStore = defineStore("pizzas", () => {
  const page = ref<Paginated<Pizza> | null>(null);
  const isListLoading = ref(false);
  const listError = ref<unknown>(null);
  const catalogTotal = ref<number | null>(null);
  const isCatalogTotalLoading = ref(false);
  const selected = ref<Pizza | null>(null);
  const isSelectedLoading = ref(false);
  const selectedError = ref<unknown>(null);

  const listRequest = createLatestRequest({ isLoading: isListLoading, error: listError });
  const selectedRequest = createLatestRequest({
    isLoading: isSelectedLoading,
    error: selectedError,
  });
  let lastListQuery: Required<PizzaListQuery> | null = null;

  function fetchList(query: PizzaListQuery): Promise<void> {
    const normalizedQuery = normalizeListQuery(query);
    // The menu and the admin list share this page with different page sizes; rows loaded for
    // the other view must not show while this view's first page loads.
    if (lastListQuery?.limit !== normalizedQuery.limit) {
      page.value = null;
      lastListQuery = null;
    }
    return listRequest.run(
      () => pizzasApi.listPizzas(normalizedQuery),
      (result) => {
        page.value = result;
        lastListQuery = normalizedQuery;
      }
    );
  }

  const catalogTotalLoader = createTotalLoader({
    request: () => pizzasApi.listPizzas({ page: 1, limit: 1 }),
    total: catalogTotal,
    context: "Pizza catalog total",
    isLoading: isCatalogTotalLoading,
  });

  function fetchCatalogTotal(): Promise<void> {
    return catalogTotalLoader.load();
  }

  function fetchPizza(id: string): Promise<void> {
    if (selected.value?.id !== id) {
      selected.value = page.value?.data.find((pizza) => pizza.id === id) ?? null;
    }
    return selectedRequest.run(
      () => pizzasApi.getPizza(id),
      (result) => {
        selected.value = result;
      }
    );
  }

  function storeSavedPizza(pizza: Pizza): Pizza {
    selected.value = pizza;
    if (page.value?.data.some((item) => item.id === pizza.id)) {
      page.value = {
        ...page.value,
        data: page.value.data.map((item) => (item.id === pizza.id ? pizza : item)),
      };
    }
    return pizza;
  }

  async function createPizza(payload: PizzaPayload): Promise<Pizza> {
    return storeSavedPizza(await pizzasApi.createPizza(payload));
  }

  async function updatePizza(id: string, payload: PizzaPayload): Promise<Pizza> {
    return storeSavedPizza(await pizzasApi.updatePizza(id, payload));
  }

  async function uploadImage(id: string, image: File): Promise<Pizza> {
    return storeSavedPizza(await pizzasApi.uploadPizzaImage(id, image));
  }

  async function deletePizza(id: string): Promise<void> {
    await pizzasApi.deletePizza(id);
    if (selected.value?.id === id) {
      selectedRequest.cancel();
      selected.value = null;
    }
    await Promise.all([
      lastListQuery ? fetchList(lastListQuery) : Promise.resolve(),
      fetchCatalogTotal(),
    ]);
  }

  function $reset(): void {
    listRequest.cancel();
    catalogTotalLoader.cancel();
    selectedRequest.cancel();
    lastListQuery = null;
    page.value = null;
    listError.value = null;
    catalogTotal.value = null;
    selected.value = null;
    selectedError.value = null;
  }

  registerStoreReset("pizzas", $reset);

  return {
    page,
    isListLoading,
    listError,
    catalogTotal,
    isCatalogTotalLoading,
    selected,
    isSelectedLoading,
    selectedError,
    fetchList,
    fetchCatalogTotal,
    fetchPizza,
    createPizza,
    updatePizza,
    uploadImage,
    deletePizza,
    $reset,
  };
});

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(usePizzasStore, import.meta.hot));
}
