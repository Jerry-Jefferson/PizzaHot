import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it, vi } from "vitest";

import * as ingredientsApi from "@/services/api/ingredients";
import { useIngredientsStore } from "@/stores/ingredients";
import { resetAllStores } from "@/stores/reset-stores";
import type { Ingredient } from "@/types/pizza.types";

vi.mock("@/services/api/ingredients", () => ({
  listIngredients: vi.fn(),
  createIngredient: vi.fn(),
}));

const BASIL = { id: "i1", name: "Basil" } as Ingredient;
const OREGANO = { id: "i2", name: "Oregano" } as Ingredient;

beforeEach(() => {
  setActivePinia(createPinia());
  vi.resetAllMocks();
});

describe("ingredients store", () => {
  describe("ensureLoaded", () => {
    it("loads all ingredients", async () => {
      vi.mocked(ingredientsApi.listIngredients).mockResolvedValue([BASIL]);
      const ingredients = useIngredientsStore();

      const loading = ingredients.ensureLoaded();

      expect(ingredients.isLoading).toBe(true);
      await loading;
      expect(ingredients.items).toEqual([BASIL]);
      expect(ingredients.isLoaded).toBe(true);
      expect(ingredients.isLoading).toBe(false);
    });

    it("loads only once per session", async () => {
      vi.mocked(ingredientsApi.listIngredients).mockResolvedValue([BASIL]);
      const ingredients = useIngredientsStore();

      await ingredients.ensureLoaded();
      await ingredients.ensureLoaded();

      expect(ingredientsApi.listIngredients).toHaveBeenCalledTimes(1);
    });

    it("does not start a second request while one is in flight", async () => {
      vi.mocked(ingredientsApi.listIngredients).mockResolvedValue([BASIL]);
      const ingredients = useIngredientsStore();

      await Promise.all([ingredients.ensureLoaded(), ingredients.ensureLoaded()]);

      expect(ingredientsApi.listIngredients).toHaveBeenCalledTimes(1);
    });

    it("stores the error and loads again on the next call", async () => {
      const failure = new Error("Network Error");
      vi.mocked(ingredientsApi.listIngredients)
        .mockRejectedValueOnce(failure)
        .mockResolvedValueOnce([BASIL]);
      const ingredients = useIngredientsStore();

      await ingredients.ensureLoaded();

      expect(ingredients.error).toBe(failure);
      expect(ingredients.isLoaded).toBe(false);
      expect(ingredients.isLoading).toBe(false);

      await ingredients.ensureLoaded();

      expect(ingredients.error).toBeNull();
      expect(ingredients.items).toEqual([BASIL]);
    });
  });

  describe("createIngredient", () => {
    it("creates the ingredient and appends it to the list", async () => {
      vi.mocked(ingredientsApi.listIngredients).mockResolvedValue([BASIL]);
      vi.mocked(ingredientsApi.createIngredient).mockResolvedValue(OREGANO);
      const ingredients = useIngredientsStore();
      await ingredients.ensureLoaded();

      await expect(ingredients.createIngredient("Oregano")).resolves.toEqual(OREGANO);

      expect(ingredientsApi.createIngredient).toHaveBeenCalledWith("Oregano");
      expect(ingredients.items).toEqual([BASIL, OREGANO]);
    });

    it("rethrows the error and leaves the list unchanged", async () => {
      const failure = new Error("Conflict");
      vi.mocked(ingredientsApi.listIngredients).mockResolvedValue([BASIL]);
      vi.mocked(ingredientsApi.createIngredient).mockRejectedValue(failure);
      const ingredients = useIngredientsStore();
      await ingredients.ensureLoaded();

      await expect(ingredients.createIngredient("Basil")).rejects.toBe(failure);

      expect(ingredients.items).toEqual([BASIL]);
    });
  });

  describe("$reset", () => {
    it("clears the ingredients so the next call loads them again", async () => {
      vi.mocked(ingredientsApi.listIngredients).mockResolvedValue([BASIL]);
      const ingredients = useIngredientsStore();
      await ingredients.ensureLoaded();

      resetAllStores();

      expect(ingredients.items).toEqual([]);
      expect(ingredients.isLoaded).toBe(false);

      await ingredients.ensureLoaded();

      expect(ingredientsApi.listIngredients).toHaveBeenCalledTimes(2);
    });
  });
});
