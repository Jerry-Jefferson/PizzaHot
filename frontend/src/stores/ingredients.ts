import { acceptHMRUpdate, defineStore } from "pinia";
import { ref } from "vue";

import * as ingredientsApi from "@/services/api/ingredients";
import type { Ingredient } from "@/types/pizza.types";

import { registerStoreReset } from "./helpers/reset-stores";

export const useIngredientsStore = defineStore("ingredients", () => {
  const items = ref<Ingredient[]>([]);
  const isLoading = ref(false);
  const error = ref<unknown>(null);

  let isLoaded = false;
  let inFlightLoad: Promise<void> | null = null;
  let session = {};

  async function load(): Promise<void> {
    const startedIn = session;
    isLoading.value = true;
    error.value = null;
    try {
      const result = await ingredientsApi.listIngredients();
      if (startedIn === session) {
        items.value = result;
        isLoaded = true;
      }
    } catch (loadError) {
      if (startedIn === session) {
        error.value = loadError;
      }
    } finally {
      if (startedIn === session) {
        isLoading.value = false;
        inFlightLoad = null;
      }
    }
  }

  function ensureLoaded(): Promise<void> {
    if (isLoaded) {
      return Promise.resolve();
    }
    inFlightLoad ??= load();
    return inFlightLoad;
  }

  async function createIngredient(name: string): Promise<Ingredient> {
    const ingredient = await ingredientsApi.createIngredient(name);
    items.value = [...items.value, ingredient];
    return ingredient;
  }

  function $reset(): void {
    session = {};
    isLoaded = false;
    inFlightLoad = null;
    items.value = [];
    isLoading.value = false;
    error.value = null;
  }

  registerStoreReset("ingredients", $reset);

  return { items, isLoading, error, ensureLoaded, createIngredient, $reset };
});

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(useIngredientsStore, import.meta.hot));
}
