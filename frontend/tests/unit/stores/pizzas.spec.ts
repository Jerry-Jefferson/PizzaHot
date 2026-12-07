import { createPinia, setActivePinia } from "pinia";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import * as pizzasApi from "@/services/api/pizzas";
import { resetAllStores } from "@/stores/helpers/reset-stores";
import { usePizzasStore } from "@/stores/pizzas";
import type { Paginated } from "@/types/pagination.types";
import type { Pizza, PizzaPayload } from "@/types/pizza.types";
import { ADMIN_PIZZAS_PAGE_SIZE, MENU_PAGE_SIZE } from "@/utils/constants/pizza.constants";

vi.mock("@/services/api/pizzas", () => ({
  listPizzas: vi.fn(),
  getPizza: vi.fn(),
  createPizza: vi.fn(),
  updatePizza: vi.fn(),
  uploadPizzaImage: vi.fn(),
  deletePizza: vi.fn(),
}));

const pizza = (id: string, overrides: Partial<Pizza> = {}): Pizza =>
  ({ id, name: `Pizza ${id}`, price: 10, ...overrides }) as Pizza;

const pageOf = (data: Pizza[], page = 1, total = data.length): Paginated<Pizza> => ({
  data,
  page,
  limit: MENU_PAGE_SIZE,
  total,
  totalPages: Math.max(1, Math.ceil(total / MENU_PAGE_SIZE)),
});

const PAYLOAD: PizzaPayload = {
  name: "Margherita",
  description: "Classic",
  price: 12.5,
  ingredientIds: ["i1"],
};

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((onResolve, onReject) => {
    resolve = onResolve;
    reject = onReject;
  });
  return { promise, resolve, reject };
}

async function storeWithPage(page: Paginated<Pizza>) {
  vi.mocked(pizzasApi.listPizzas).mockResolvedValueOnce(page);
  const store = usePizzasStore();
  await store.fetchList({ page: page.page, limit: MENU_PAGE_SIZE });
  vi.mocked(pizzasApi.listPizzas).mockClear();
  return store;
}

beforeEach(() => {
  setActivePinia(createPinia());
  vi.resetAllMocks();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("pizzas store", () => {
  describe("fetchList", () => {
    it("loads a page with defaults for a missing page, limit and search", async () => {
      vi.mocked(pizzasApi.listPizzas).mockResolvedValue(pageOf([pizza("p1")]));
      const store = usePizzasStore();

      const loading = store.fetchList({ search: "  diavola " });

      expect(store.isListLoading).toBe(true);
      await loading;
      expect(pizzasApi.listPizzas).toHaveBeenCalledWith({
        page: 1,
        limit: MENU_PAGE_SIZE,
        search: "diavola",
      });
      expect(store.page).toEqual(pageOf([pizza("p1")]));
      expect(store.isListLoading).toBe(false);
    });

    it("keeps the previous page on screen while the next one loads", async () => {
      const store = await storeWithPage(pageOf([pizza("p1")], 1, 20));
      const nextPage = deferred<Paginated<Pizza>>();
      vi.mocked(pizzasApi.listPizzas).mockReturnValueOnce(nextPage.promise);

      const loading = store.fetchList({ page: 2 });

      expect(store.isListLoading).toBe(true);
      expect(store.page?.data).toEqual([pizza("p1")]);
      nextPage.resolve(pageOf([pizza("p2")], 2, 20));
      await loading;
      expect(store.page?.data).toEqual([pizza("p2")]);
    });

    it("drops a page loaded with another page size while the new one loads", async () => {
      const store = await storeWithPage(pageOf([pizza("p1")], 1, 20));
      const adminPage = deferred<Paginated<Pizza>>();
      vi.mocked(pizzasApi.listPizzas).mockReturnValueOnce(adminPage.promise);

      const loading = store.fetchList({ page: 1, limit: ADMIN_PIZZAS_PAGE_SIZE });
      const pageWhileLoading = store.page;
      adminPage.resolve(pageOf([pizza("p2")], 1, 20));
      await loading;

      expect(pageWhileLoading).toBeNull();
      expect(store.page?.data).toEqual([pizza("p2")]);
    });

    it("ignores a response for a query that is no longer the latest", async () => {
      const firstPage = deferred<Paginated<Pizza>>();
      const secondPage = deferred<Paginated<Pizza>>();
      vi.mocked(pizzasApi.listPizzas)
        .mockReturnValueOnce(firstPage.promise)
        .mockReturnValueOnce(secondPage.promise);
      const store = usePizzasStore();

      const firstLoading = store.fetchList({ page: 1 });
      const secondLoading = store.fetchList({ page: 2 });
      secondPage.resolve(pageOf([pizza("p2")], 2, 20));
      await secondLoading;
      firstPage.resolve(pageOf([pizza("p1")], 1, 20));
      await firstLoading;

      expect(store.page?.data).toEqual([pizza("p2")]);
      expect(store.isListLoading).toBe(false);
    });

    it("stores the error and keeps the previously loaded page", async () => {
      const failure = new Error("Network Error");
      const store = await storeWithPage(pageOf([pizza("p1")]));
      vi.mocked(pizzasApi.listPizzas).mockRejectedValueOnce(failure);

      await store.fetchList({ page: 2 });

      expect(store.listError).toBe(failure);
      expect(store.page?.data).toEqual([pizza("p1")]);
    });
  });

  describe("fetchCatalogTotal", () => {
    it("loads the total number of pizzas with a one-item page", async () => {
      vi.mocked(pizzasApi.listPizzas).mockResolvedValue(pageOf([pizza("p1")], 1, 12));
      const store = usePizzasStore();

      await store.fetchCatalogTotal();

      expect(pizzasApi.listPizzas).toHaveBeenCalledWith({ page: 1, limit: 1 });
      expect(store.catalogTotal).toBe(12);
    });

    it("sets the catalog total loading flag while the request is in flight", async () => {
      const response = deferred<Paginated<Pizza>>();
      vi.mocked(pizzasApi.listPizzas).mockReturnValue(response.promise);
      const store = usePizzasStore();

      const loading = store.fetchCatalogTotal();
      const loadingWhileInFlight = store.isCatalogTotalLoading;
      response.resolve(pageOf([], 1, 12));
      await loading;

      expect(loadingWhileInFlight).toBe(true);
      expect(store.isCatalogTotalLoading).toBe(false);
    });

    it("logs a failure and keeps the total unknown", async () => {
      const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);
      vi.mocked(pizzasApi.listPizzas).mockRejectedValue(new Error("Network Error"));
      const store = usePizzasStore();

      await store.fetchCatalogTotal();

      expect(store.catalogTotal).toBeNull();
      expect(consoleError).toHaveBeenCalledOnce();
    });
  });

  describe("fetchPizza", () => {
    it("shows the pizza from the loaded page before the request answers", async () => {
      const store = await storeWithPage(pageOf([pizza("p1"), pizza("p2")]));
      const request = deferred<Pizza>();
      vi.mocked(pizzasApi.getPizza).mockReturnValueOnce(request.promise);

      const loading = store.fetchPizza("p2");

      expect(store.selected).toEqual(pizza("p2"));
      expect(store.isSelectedLoading).toBe(true);
      request.resolve(pizza("p2", { price: 11 }));
      await loading;
      expect(store.selected).toEqual(pizza("p2", { price: 11 }));
      expect(store.isSelectedLoading).toBe(false);
    });

    it("clears a different selected pizza that is not on the loaded page", async () => {
      vi.mocked(pizzasApi.getPizza).mockResolvedValueOnce(pizza("p1"));
      const store = usePizzasStore();
      await store.fetchPizza("p1");
      const request = deferred<Pizza>();
      vi.mocked(pizzasApi.getPizza).mockReturnValueOnce(request.promise);

      const loading = store.fetchPizza("p9");

      expect(store.selected).toBeNull();
      request.resolve(pizza("p9"));
      await loading;
      expect(store.selected).toEqual(pizza("p9"));
    });

    it("ignores a response for a pizza that is no longer the latest", async () => {
      const first = deferred<Pizza>();
      const second = deferred<Pizza>();
      vi.mocked(pizzasApi.getPizza)
        .mockReturnValueOnce(first.promise)
        .mockReturnValueOnce(second.promise);
      const store = usePizzasStore();

      const firstLoading = store.fetchPizza("p1");
      const secondLoading = store.fetchPizza("p2");
      second.resolve(pizza("p2"));
      await secondLoading;
      first.resolve(pizza("p1"));
      await firstLoading;

      expect(store.selected).toEqual(pizza("p2"));
      expect(store.isSelectedLoading).toBe(false);
    });

    it("stores the error when the pizza fails to load", async () => {
      const failure = new Error("Not found");
      vi.mocked(pizzasApi.getPizza).mockRejectedValue(failure);
      const store = usePizzasStore();

      await store.fetchPizza("p1");

      expect(store.selectedError).toBe(failure);
      expect(store.selected).toBeNull();
      expect(store.isSelectedLoading).toBe(false);
    });
  });

  describe("saving", () => {
    it("creates a pizza and selects it", async () => {
      vi.mocked(pizzasApi.createPizza).mockResolvedValue(pizza("p3"));
      const store = usePizzasStore();

      await expect(store.createPizza(PAYLOAD)).resolves.toEqual(pizza("p3"));

      expect(pizzasApi.createPizza).toHaveBeenCalledWith(PAYLOAD);
      expect(store.selected).toEqual(pizza("p3"));
    });

    it("updates a pizza, selects it and replaces it on the loaded page", async () => {
      const updated = pizza("p1", { name: "Renamed" });
      vi.mocked(pizzasApi.updatePizza).mockResolvedValue(updated);
      const store = await storeWithPage(pageOf([pizza("p1"), pizza("p2")]));

      await store.updatePizza("p1", PAYLOAD);

      expect(pizzasApi.updatePizza).toHaveBeenCalledWith("p1", PAYLOAD);
      expect(store.selected).toEqual(updated);
      expect(store.page?.data).toEqual([updated, pizza("p2")]);
    });

    it("uploads an image and selects the returned pizza", async () => {
      const image = new File(["x"], "pizza.png", { type: "image/png" });
      const withImage = pizza("p1", { image: "pizzas/p1.png" });
      vi.mocked(pizzasApi.uploadPizzaImage).mockResolvedValue(withImage);
      const store = usePizzasStore();

      await store.uploadImage("p1", image);

      expect(pizzasApi.uploadPizzaImage).toHaveBeenCalledWith("p1", image);
      expect(store.selected).toEqual(withImage);
    });

    it("rethrows a failed save and leaves the selection unchanged", async () => {
      const failure = new Error("Conflict");
      vi.mocked(pizzasApi.updatePizza).mockRejectedValue(failure);
      const store = usePizzasStore();

      await expect(store.updatePizza("p1", PAYLOAD)).rejects.toBe(failure);

      expect(store.selected).toBeNull();
    });
  });

  describe("deletePizza", () => {
    it("deletes the pizza, then refetches the last list query and the catalog total", async () => {
      vi.mocked(pizzasApi.deletePizza).mockResolvedValue();
      const store = await storeWithPage(pageOf([pizza("p1"), pizza("p2")], 2, 20));
      vi.mocked(pizzasApi.listPizzas).mockImplementation((query = {}) =>
        Promise.resolve(
          query.limit === 1 ? pageOf([pizza("p2")], 1, 19) : pageOf([pizza("p2")], 2, 19)
        )
      );

      await store.deletePizza("p1");

      expect(pizzasApi.deletePizza).toHaveBeenCalledWith("p1");
      expect(pizzasApi.listPizzas).toHaveBeenCalledWith({
        page: 2,
        limit: MENU_PAGE_SIZE,
        search: "",
      });
      expect(pizzasApi.listPizzas).toHaveBeenCalledWith({ page: 1, limit: 1 });
      expect(store.page?.data).toEqual([pizza("p2")]);
      expect(store.catalogTotal).toBe(19);
    });

    it("refetches the page on screen, not a later query that failed", async () => {
      vi.mocked(pizzasApi.deletePizza).mockResolvedValue();
      const store = await storeWithPage(pageOf([pizza("p1"), pizza("p2")], 1, 20));
      vi.mocked(pizzasApi.listPizzas).mockRejectedValueOnce(new Error("Network Error"));
      await store.fetchList({ page: 2, limit: MENU_PAGE_SIZE });
      vi.mocked(pizzasApi.listPizzas).mockClear();
      vi.mocked(pizzasApi.listPizzas).mockResolvedValue(pageOf([pizza("p2")], 1, 19));

      await store.deletePizza("p1");

      expect(pizzasApi.listPizzas).toHaveBeenCalledWith({
        page: 1,
        limit: MENU_PAGE_SIZE,
        search: "",
      });
      expect(pizzasApi.listPizzas).not.toHaveBeenCalledWith(expect.objectContaining({ page: 2 }));
    });

    it("does not refetch the other view's page after a page-size switch failed", async () => {
      vi.mocked(pizzasApi.deletePizza).mockResolvedValue();
      const store = await storeWithPage(pageOf([pizza("p1")], 1, 20));
      vi.mocked(pizzasApi.listPizzas).mockRejectedValueOnce(new Error("Network Error"));
      await store.fetchList({ page: 1, limit: ADMIN_PIZZAS_PAGE_SIZE });
      vi.mocked(pizzasApi.listPizzas).mockClear();
      vi.mocked(pizzasApi.listPizzas).mockResolvedValue(pageOf([], 1, 19));

      await store.deletePizza("p1");

      expect(pizzasApi.listPizzas).toHaveBeenCalledExactlyOnceWith({ page: 1, limit: 1 });
    });

    it("clears the selection when the selected pizza is deleted", async () => {
      vi.mocked(pizzasApi.getPizza).mockResolvedValue(pizza("p1"));
      vi.mocked(pizzasApi.deletePizza).mockResolvedValue();
      vi.mocked(pizzasApi.listPizzas).mockResolvedValue(pageOf([]));
      const store = usePizzasStore();
      await store.fetchPizza("p1");

      await store.deletePizza("p1");

      expect(store.selected).toBeNull();
    });

    it("rethrows a failed delete without refetching", async () => {
      const failure = new Error("Server error");
      vi.mocked(pizzasApi.deletePizza).mockRejectedValue(failure);
      const store = await storeWithPage(pageOf([pizza("p1")]));

      await expect(store.deletePizza("p1")).rejects.toBe(failure);

      expect(pizzasApi.listPizzas).not.toHaveBeenCalled();
      expect(store.page?.data).toEqual([pizza("p1")]);
    });
  });

  describe("$reset", () => {
    it("clears the list, total and selection when every store is reset", async () => {
      vi.mocked(pizzasApi.getPizza).mockResolvedValue(pizza("p1"));
      const store = await storeWithPage(pageOf([pizza("p1")]));
      vi.mocked(pizzasApi.listPizzas).mockResolvedValue(pageOf([pizza("p1")], 1, 5));
      await store.fetchCatalogTotal();
      await store.fetchPizza("p1");

      resetAllStores();

      expect(store.page).toBeNull();
      expect(store.catalogTotal).toBeNull();
      expect(store.selected).toBeNull();
      expect(store.listError).toBeNull();
      expect(store.selectedError).toBeNull();
    });

    it("drops a list response that arrives after the reset", async () => {
      const request = deferred<Paginated<Pizza>>();
      vi.mocked(pizzasApi.listPizzas).mockReturnValueOnce(request.promise);
      const store = usePizzasStore();

      const loading = store.fetchList({ page: 1 });
      store.$reset();
      request.resolve(pageOf([pizza("p1")]));
      await loading;

      expect(store.page).toBeNull();
      expect(store.isListLoading).toBe(false);
    });
  });
});
