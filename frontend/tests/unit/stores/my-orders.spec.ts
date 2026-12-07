import { createPinia, setActivePinia } from "pinia";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import * as ordersApi from "@/services/api/orders";
import { resetAllStores } from "@/stores/helpers/reset-stores";
import { useMyOrdersStore } from "@/stores/my-orders";
import { type Order, OrderStatus } from "@/types/order.types";
import type { Paginated } from "@/types/pagination.types";
import { MY_ORDERS_PAGE_SIZE } from "@/utils/constants/order.constants";

vi.mock("@/services/api/orders", () => ({ listMyOrders: vi.fn(), getMyOrder: vi.fn() }));

const order = (id: string, status: OrderStatus = OrderStatus.COMPLETED): Order =>
  ({ id, status, finalPrice: 20 }) as Order;

const pageOf = (data: Order[], page = 1, total = data.length): Paginated<Order> => ({
  data,
  page,
  limit: MY_ORDERS_PAGE_SIZE,
  total,
  totalPages: Math.max(1, Math.ceil(total / MY_ORDERS_PAGE_SIZE)),
});

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((onResolve, onReject) => {
    resolve = onResolve;
    reject = onReject;
  });
  return { promise, resolve, reject };
}

beforeEach(() => {
  setActivePinia(createPinia());
  vi.resetAllMocks();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("my-orders store", () => {
  describe("fetchList", () => {
    it("loads the first page with the default page size", async () => {
      vi.mocked(ordersApi.listMyOrders).mockResolvedValue(pageOf([order("o1")]));
      const store = useMyOrdersStore();

      const loading = store.fetchList({});

      expect(store.isListLoading).toBe(true);
      await loading;
      expect(ordersApi.listMyOrders).toHaveBeenCalledWith({ page: 1, limit: MY_ORDERS_PAGE_SIZE });
      expect(store.page?.data).toEqual([order("o1")]);
      expect(store.isListLoading).toBe(false);
    });

    it("keeps the previous page while the next one loads", async () => {
      vi.mocked(ordersApi.listMyOrders).mockResolvedValueOnce(pageOf([order("o1")], 1, 20));
      const store = useMyOrdersStore();
      await store.fetchList({ page: 1 });
      const nextPage = deferred<Paginated<Order>>();
      vi.mocked(ordersApi.listMyOrders).mockReturnValueOnce(nextPage.promise);

      const loading = store.fetchList({ page: 2 });

      expect(store.page?.data).toEqual([order("o1")]);
      nextPage.resolve(pageOf([order("o2")], 2, 20));
      await loading;
      expect(store.page?.data).toEqual([order("o2")]);
    });

    it("ignores a response for a page that is no longer the latest", async () => {
      const first = deferred<Paginated<Order>>();
      const second = deferred<Paginated<Order>>();
      vi.mocked(ordersApi.listMyOrders)
        .mockReturnValueOnce(first.promise)
        .mockReturnValueOnce(second.promise);
      const store = useMyOrdersStore();

      const firstLoading = store.fetchList({ page: 1 });
      const secondLoading = store.fetchList({ page: 2 });
      second.resolve(pageOf([order("o2")], 2, 20));
      await secondLoading;
      first.resolve(pageOf([order("o1")], 1, 20));
      await firstLoading;

      expect(store.page?.data).toEqual([order("o2")]);
      expect(store.isListLoading).toBe(false);
    });

    it("stores the error and keeps the previously loaded page", async () => {
      const failure = new Error("Network Error");
      vi.mocked(ordersApi.listMyOrders)
        .mockResolvedValueOnce(pageOf([order("o1")]))
        .mockRejectedValueOnce(failure);
      const store = useMyOrdersStore();

      await store.fetchList({ page: 1 });
      await store.fetchList({ page: 2 });

      expect(store.listError).toBe(failure);
      expect(store.page?.data).toEqual([order("o1")]);
    });
  });

  describe("hasActiveOrders", () => {
    it.each([
      [[order("o1"), order("o2", OrderStatus.CANCELLED)], false],
      [[order("o1"), order("o2", OrderStatus.PREPARING)], true],
    ])("is %# for the loaded page", async (orders, expected) => {
      vi.mocked(ordersApi.listMyOrders).mockResolvedValue(pageOf(orders));
      const store = useMyOrdersStore();

      await store.fetchList({ page: 1 });

      expect(store.hasActiveOrders).toBe(expected);
    });

    it("is false before anything is loaded", () => {
      expect(useMyOrdersStore().hasActiveOrders).toBe(false);
    });
  });

  describe("fetchOrderCount", () => {
    it("reads the total from a one-order page", async () => {
      vi.mocked(ordersApi.listMyOrders).mockResolvedValue(pageOf([order("o1")], 1, 7));
      const store = useMyOrdersStore();

      await store.fetchOrderCount();

      expect(ordersApi.listMyOrders).toHaveBeenCalledWith({ page: 1, limit: 1 });
      expect(store.orderCount).toBe(7);
      expect(store.page).toBeNull();
    });

    it("logs a failure and keeps the count unknown", async () => {
      const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);
      vi.mocked(ordersApi.listMyOrders).mockRejectedValue(new Error("Network Error"));
      const store = useMyOrdersStore();

      await store.fetchOrderCount();

      expect(store.orderCount).toBeNull();
      expect(consoleError).toHaveBeenCalledOnce();
    });
  });

  describe("fetchOrder", () => {
    it("loads the order and reports whether it is still active", async () => {
      vi.mocked(ordersApi.getMyOrder).mockResolvedValue(order("o1", OrderStatus.DELIVERING));
      const store = useMyOrdersStore();

      const loading = store.fetchOrder("o1");

      expect(store.isSelectedLoading).toBe(true);
      await loading;
      expect(ordersApi.getMyOrder).toHaveBeenCalledWith("o1");
      expect(store.selected).toEqual(order("o1", OrderStatus.DELIVERING));
      expect(store.isSelectedActive).toBe(true);
      expect(store.isSelectedLoading).toBe(false);
    });

    it("is not active once the order reaches a final status", async () => {
      vi.mocked(ordersApi.getMyOrder).mockResolvedValue(order("o1", OrderStatus.COMPLETED));
      const store = useMyOrdersStore();

      await store.fetchOrder("o1");

      expect(store.isSelectedActive).toBe(false);
    });

    it("keeps the same order on screen while it is refreshed", async () => {
      vi.mocked(ordersApi.getMyOrder).mockResolvedValueOnce(order("o1", OrderStatus.PENDING));
      const store = useMyOrdersStore();
      await store.fetchOrder("o1");
      const refresh = deferred<Order>();
      vi.mocked(ordersApi.getMyOrder).mockReturnValueOnce(refresh.promise);

      const loading = store.fetchOrder("o1");

      expect(store.selected).toEqual(order("o1", OrderStatus.PENDING));
      refresh.resolve(order("o1", OrderStatus.CONFIRMED));
      await loading;
      expect(store.selected?.status).toBe(OrderStatus.CONFIRMED);
    });

    it("clears a different order while the new one loads", async () => {
      vi.mocked(ordersApi.getMyOrder).mockResolvedValueOnce(order("o1"));
      const store = useMyOrdersStore();
      await store.fetchOrder("o1");
      const next = deferred<Order>();
      vi.mocked(ordersApi.getMyOrder).mockReturnValueOnce(next.promise);

      const loading = store.fetchOrder("o2");

      expect(store.selected).toBeNull();
      next.resolve(order("o2"));
      await loading;
      expect(store.selected).toEqual(order("o2"));
    });

    it("ignores a response for an order that is no longer the latest", async () => {
      const first = deferred<Order>();
      const second = deferred<Order>();
      vi.mocked(ordersApi.getMyOrder)
        .mockReturnValueOnce(first.promise)
        .mockReturnValueOnce(second.promise);
      const store = useMyOrdersStore();

      const firstLoading = store.fetchOrder("o1");
      const secondLoading = store.fetchOrder("o2");
      second.resolve(order("o2"));
      await secondLoading;
      first.resolve(order("o1"));
      await firstLoading;

      expect(store.selected).toEqual(order("o2"));
      expect(store.isSelectedLoading).toBe(false);
    });

    it("stores the error when the order fails to load", async () => {
      const failure = new Error("Not found");
      vi.mocked(ordersApi.getMyOrder).mockRejectedValue(failure);
      const store = useMyOrdersStore();

      await store.fetchOrder("o1");

      expect(store.selectedError).toBe(failure);
      expect(store.selected).toBeNull();
    });
  });

  describe("$reset", () => {
    it("clears the list, count and selected order when every store is reset", async () => {
      vi.mocked(ordersApi.listMyOrders).mockResolvedValue(pageOf([order("o1")], 1, 4));
      vi.mocked(ordersApi.getMyOrder).mockResolvedValue(order("o1"));
      const store = useMyOrdersStore();
      await store.fetchList({ page: 1 });
      await store.fetchOrderCount();
      await store.fetchOrder("o1");

      resetAllStores();

      expect(store.page).toBeNull();
      expect(store.orderCount).toBeNull();
      expect(store.selected).toBeNull();
    });

    it("drops an order response that arrives after the reset", async () => {
      const request = deferred<Order>();
      vi.mocked(ordersApi.getMyOrder).mockReturnValueOnce(request.promise);
      const store = useMyOrdersStore();

      const loading = store.fetchOrder("o1");
      store.$reset();
      request.resolve(order("o1"));
      await loading;

      expect(store.selected).toBeNull();
      expect(store.isSelectedLoading).toBe(false);
    });
  });
});
