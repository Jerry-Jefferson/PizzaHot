import { acceptHMRUpdate, defineStore } from "pinia";
import { ref } from "vue";

import * as pizzasApi from "@/services/api/pizzas";
import type { Paginated } from "@/types/pagination.types";
import type { Pizza, PizzaListQuery, PizzaPayload } from "@/types/pizza.types";
import { MENU_PAGE_SIZE } from "@/utils/constants/pizza.constants";
import { logError } from "@/utils/logger";

import { registerStoreReset } from "./reset-stores";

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
  const selected = ref<Pizza | null>(null);
  const isSelectedLoading = ref(false);
  const selectedError = ref<unknown>(null);

  let lastListQuery: Required<PizzaListQuery> | null = null;
  let latestListRequest: object | null = null;
  let latestSelectedRequest: object | null = null;

  async function fetchList(query: PizzaListQuery): Promise<void> {
    const normalizedQuery = normalizeListQuery(query);
    const request = {};
    lastListQuery = normalizedQuery;
    latestListRequest = request;
    // Paging and searching outpace responses; only the latest request may write state.
    const isLatest = (): boolean => request === latestListRequest;
    isListLoading.value = true;
    listError.value = null;
    try {
      const result = await pizzasApi.listPizzas(normalizedQuery);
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

  async function fetchCatalogTotal(): Promise<void> {
    try {
      const result = await pizzasApi.listPizzas({ page: 1, limit: 1 });
      catalogTotal.value = result.total;
    } catch (error) {
      logError("Pizza catalog total")(error);
    }
  }

  async function fetchPizza(id: string): Promise<void> {
    const request = {};
    latestSelectedRequest = request;
    // Route changes outpace responses; only the latest request may write state.
    const isLatest = (): boolean => request === latestSelectedRequest;
    if (selected.value?.id !== id) {
      selected.value = page.value?.data.find((pizza) => pizza.id === id) ?? null;
    }
    isSelectedLoading.value = true;
    selectedError.value = null;
    try {
      const result = await pizzasApi.getPizza(id);
      if (isLatest()) {
        selected.value = result;
      }
    } catch (error) {
      if (isLatest()) {
        selectedError.value = error;
      }
    } finally {
      if (isLatest()) {
        isSelectedLoading.value = false;
      }
    }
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
      latestSelectedRequest = null;
      selected.value = null;
      isSelectedLoading.value = false;
    }
    await Promise.all([
      lastListQuery ? fetchList(lastListQuery) : Promise.resolve(),
      fetchCatalogTotal(),
    ]);
  }

  function $reset(): void {
    lastListQuery = null;
    latestListRequest = null;
    latestSelectedRequest = null;
    page.value = null;
    isListLoading.value = false;
    listError.value = null;
    catalogTotal.value = null;
    selected.value = null;
    isSelectedLoading.value = false;
    selectedError.value = null;
  }

  registerStoreReset("pizzas", $reset);

  return {
    page,
    isListLoading,
    listError,
    catalogTotal,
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
