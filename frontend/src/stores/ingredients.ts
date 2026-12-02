import { acceptHMRUpdate, defineStore } from "pinia";
import { ref } from "vue";

import * as ingredientsApi from "@/services/api/ingredients";
import type { Ingredient } from "@/types/pizza.types";

import { registerStoreReset } from "./reset-stores";

export const useIngredientsStore = defineStore("ingredients", () => {
  const items = ref<Ingredient[]>([]);
  const isLoaded = ref(false);
  const isLoading = ref(false);
  const error = ref<unknown>(null);

  async function ensureLoaded(): Promise<void> {
    if (isLoaded.value || isLoading.value) {
      return;
    }
    isLoading.value = true;
    error.value = null;
    try {
      items.value = await ingredientsApi.listIngredients();
      isLoaded.value = true;
    } catch (loadError) {
      error.value = loadError;
    } finally {
      isLoading.value = false;
    }
  }

  async function createIngredient(name: string): Promise<Ingredient> {
    const ingredient = await ingredientsApi.createIngredient(name);
    items.value = [...items.value, ingredient];
    return ingredient;
  }

  function $reset(): void {
    items.value = [];
    isLoaded.value = false;
    isLoading.value = false;
    error.value = null;
  }

  registerStoreReset("ingredients", $reset);

  return { items, isLoaded, isLoading, error, ensureLoaded, createIngredient, $reset };
});

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(useIngredientsStore, import.meta.hot));
}
