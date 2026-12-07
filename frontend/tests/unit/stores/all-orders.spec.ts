import { createPinia, setActivePinia } from "pinia";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import * as ordersApi from "@/services/api/orders";
import { useAllOrdersStore } from "@/stores/all-orders";
import { resetAllStores } from "@/stores/helpers/reset-stores";
import { useUserOrdersStore } from "@/stores/user-orders";
import { type Order, type OrderSearchQuery, OrderStatus } from "@/types/order.types";
import type { Paginated } from "@/types/pagination.types";

vi.mock("@/services/api/orders", () => ({
  searchOrders: vi.fn(),
  getOrdersByUser: vi.fn(),
  updateOrderStatus: vi.fn(),
}));

const order = (id: string, status: OrderStatus = OrderStatus.PENDING): Order =>
  ({ id, status, userId: "u1", finalPrice: 20 }) as Order;

const pageOf = (
  data: Order[],
  page = 1,
  total = data.length,
  totalPages = 1
): Paginated<Order> => ({
  data,
  page,
  limit: data.length,
  total,
  totalPages,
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

function serveSearch(pendingTotal: number, page: Paginated<Order>): void {
  vi.mocked(ordersApi.searchOrders).mockImplementation((query: OrderSearchQuery = {}) =>
    Promise.resolve(query.status === OrderStatus.PENDING ? pageOf([], 1, pendingTotal) : page)
  );
}

beforeEach(() => {
  setActivePinia(createPinia());
  vi.resetAllMocks();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("all-orders store", () => {
  describe("search", () => {
    it("loads the orders matching the query", async () => {
      const query = { page: 2, limit: 10, status: OrderStatus.CONFIRMED };
      vi.mocked(ordersApi.searchOrders).mockResolvedValue(pageOf([order("o1")]));
      const store = useAllOrdersStore();

      const loading = store.search(query);

      expect(store.isSearchLoading).toBe(true);
      await loading;
      expect(ordersApi.searchOrders).toHaveBeenCalledWith(query);
      expect(store.searchResult?.data).toEqual([order("o1")]);
      expect(store.isSearchLoading).toBe(false);
    });

    it("keeps the previous result while the next one loads", async () => {
      vi.mocked(ordersApi.searchOrders).mockResolvedValueOnce(pageOf([order("o1")]));
      const store = useAllOrdersStore();
      await store.search({ page: 1 });
      const next = deferred<Paginated<Order>>();
      vi.mocked(ordersApi.searchOrders).mockReturnValueOnce(next.promise);

      const loading = store.search({ page: 2 });

      expect(store.searchResult?.data).toEqual([order("o1")]);
      next.resolve(pageOf([order("o2")], 2));
      await loading;
      expect(store.searchResult?.data).toEqual([order("o2")]);
    });

    it("ignores a response for a query that is no longer the latest", async () => {
      const first = deferred<Paginated<Order>>();
      const second = deferred<Paginated<Order>>();
      vi.mocked(ordersApi.searchOrders)
        .mockReturnValueOnce(first.promise)
        .mockReturnValueOnce(second.promise);
      const store = useAllOrdersStore();

      const firstLoading = store.search({ status: OrderStatus.PENDING });
      const secondLoading = store.search({ status: OrderStatus.CANCELLED });
      second.resolve(pageOf([order("o2", OrderStatus.CANCELLED)]));
      await secondLoading;
      first.resolve(pageOf([order("o1")]));
      await firstLoading;

      expect(store.searchResult?.data).toEqual([order("o2", OrderStatus.CANCELLED)]);
      expect(store.isSearchLoading).toBe(false);
    });

    it("stores the error and keeps the previous result", async () => {
      const failure = new Error("Network Error");
      vi.mocked(ordersApi.searchOrders)
        .mockResolvedValueOnce(pageOf([order("o1")]))
        .mockRejectedValueOnce(failure);
      const store = useAllOrdersStore();

      await store.search({ page: 1 });
      await store.search({ page: 2 });

      expect(store.searchError).toBe(failure);
      expect(store.searchResult?.data).toEqual([order("o1")]);
    });
  });

  describe("counts", () => {
    it("reads the total number of orders from a one-order search", async () => {
      vi.mocked(ordersApi.searchOrders).mockResolvedValue(pageOf([order("o1")], 1, 42));
      const store = useAllOrdersStore();

      await store.fetchTotalCount();

      expect(ordersApi.searchOrders).toHaveBeenCalledWith({ limit: 1 });
      expect(store.totalCount).toBe(42);
    });

    it("reads the pending count from a one-order pending search", async () => {
      serveSearch(3, pageOf([]));
      const store = useAllOrdersStore();

      const loading = store.fetchPendingCount();

      expect(store.isPendingCountLoading).toBe(true);
      await loading;
      expect(ordersApi.searchOrders).toHaveBeenCalledWith({ status: "pending", limit: 1 });
      expect(store.pendingCount).toBe(3);
      expect(store.isPendingCountLoading).toBe(false);
    });

    it("makes one request when the layout and a view ask for the pending count together", async () => {
      serveSearch(3, pageOf([]));
      const store = useAllOrdersStore();

      await Promise.all([store.fetchPendingCount(), store.fetchPendingCount()]);

      expect(ordersApi.searchOrders).toHaveBeenCalledOnce();
    });

    it("sets the total count loading flag while the request is in flight", async () => {
      const response = deferred<Paginated<Order>>();
      vi.mocked(ordersApi.searchOrders).mockReturnValue(response.promise);
      const store = useAllOrdersStore();

      const loading = store.fetchTotalCount();
      const loadingWhileInFlight = store.isTotalCountLoading;
      response.resolve(pageOf([], 1, 5));
      await loading;

      expect(loadingWhileInFlight).toBe(true);
      expect(store.isTotalCountLoading).toBe(false);
    });

    it("makes one request when the total count is asked for twice at once", async () => {
      vi.mocked(ordersApi.searchOrders).mockResolvedValue(pageOf([], 1, 5));
      const store = useAllOrdersStore();

      await Promise.all([store.fetchTotalCount(), store.fetchTotalCount()]);

      expect(ordersApi.searchOrders).toHaveBeenCalledOnce();
    });

    it("requests the total count again once the earlier request has finished", async () => {
      vi.mocked(ordersApi.searchOrders).mockResolvedValue(pageOf([], 1, 5));
      const store = useAllOrdersStore();
      await store.fetchTotalCount();

      await store.fetchTotalCount();

      expect(ordersApi.searchOrders).toHaveBeenCalledTimes(2);
    });

    it("logs a failed count and keeps it unknown", async () => {
      const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);
      vi.mocked(ordersApi.searchOrders).mockRejectedValue(new Error("Forbidden"));
      const store = useAllOrdersStore();

      await store.fetchPendingCount();
      await store.fetchTotalCount();

      expect(store.pendingCount).toBeNull();
      expect(store.totalCount).toBeNull();
      expect(consoleError).toHaveBeenCalledTimes(2);
    });

    it("drops a count that answers after every store was reset", async () => {
      const response = deferred<Paginated<Order>>();
      vi.mocked(ordersApi.searchOrders).mockReturnValue(response.promise);
      const store = useAllOrdersStore();
      const loading = store.fetchPendingCount();

      resetAllStores();
      response.resolve(pageOf([], 1, 7));
      await loading;

      expect(store.pendingCount).toBeNull();
      expect(store.isPendingCountLoading).toBe(false);
    });

    it("requests the count again after a reset while the earlier request is in flight", async () => {
      const staleResponse = deferred<Paginated<Order>>();
      vi.mocked(ordersApi.searchOrders)
        .mockReturnValueOnce(staleResponse.promise)
        .mockResolvedValueOnce(pageOf([], 1, 4));
      const store = useAllOrdersStore();
      const staleLoading = store.fetchTotalCount();
      resetAllStores();

      await store.fetchTotalCount();
      staleResponse.resolve(pageOf([], 1, 99));
      await staleLoading;

      expect(ordersApi.searchOrders).toHaveBeenCalledTimes(2);
      expect(store.totalCount).toBe(4);
    });
  });

  describe("fetchRecent", () => {
    it("loads the most recent orders", async () => {
      vi.mocked(ordersApi.searchOrders).mockResolvedValue(pageOf([order("o1"), order("o2")]));
      const store = useAllOrdersStore();

      await store.fetchRecent(5);

      expect(ordersApi.searchOrders).toHaveBeenCalledWith({ limit: 5 });
      expect(store.recentOrders).toEqual([order("o1"), order("o2")]);
    });

    it("stores the error when the recent orders fail to load", async () => {
      const failure = new Error("Network Error");
      vi.mocked(ordersApi.searchOrders).mockRejectedValue(failure);
      const store = useAllOrdersStore();

      await store.fetchRecent(5);

      expect(store.recentError).toBe(failure);
      expect(store.recentOrders).toBeNull();
      expect(store.isRecentLoading).toBe(false);
    });
  });


  describe("updateStatus", () => {
    it("replaces the order in every loaded list", async () => {
      const updated = order("o1", OrderStatus.CONFIRMED);
      vi.mocked(ordersApi.updateOrderStatus).mockResolvedValue(updated);
      vi.mocked(ordersApi.getOrdersByUser).mockResolvedValue(pageOf([order("o1"), order("o2")]));
      serveSearch(4, pageOf([order("o1"), order("o2")]));
      const store = useAllOrdersStore();
      const userOrders = useUserOrdersStore();
      await store.search({ page: 1, delivery: "pickup" });
      await store.fetchRecent(5);
      await userOrders.fetchList("u1");

      await expect(store.updateStatus("o1", OrderStatus.CONFIRMED)).resolves.toEqual(updated);

      expect(userOrders.orders).toEqual([updated, order("o2")]);
      expect(store.recentOrders).toEqual([updated, order("o2")]);
      expect(store.searchResult?.data).toEqual([updated, order("o2")]);
    });

    it("resolves without waiting for the pending count and refreshes it afterwards", async () => {
      const pendingCount = deferred<Paginated<Order>>();
      vi.mocked(ordersApi.updateOrderStatus).mockResolvedValue(order("o1", OrderStatus.CONFIRMED));
      vi.mocked(ordersApi.searchOrders).mockReturnValue(pendingCount.promise);
      const store = useAllOrdersStore();

      await store.updateStatus("o1", OrderStatus.CONFIRMED);
      const countBeforeResponse = store.pendingCount;
      pendingCount.resolve(pageOf([], 1, 3));
      await store.fetchPendingCount();

      expect(countBeforeResponse).toBeNull();
      expect(ordersApi.searchOrders).toHaveBeenCalledExactlyOnceWith({
        status: OrderStatus.PENDING,
        limit: 1,
      });
      expect(store.pendingCount).toBe(3);
    });

    it("does not refetch an earlier search", async () => {
      vi.mocked(ordersApi.updateOrderStatus).mockResolvedValue(order("o1", OrderStatus.CONFIRMED));
      serveSearch(4, pageOf([order("o1")]));
      const store = useAllOrdersStore();
      await store.search({ page: 1, delivery: "pickup" });
      vi.mocked(ordersApi.searchOrders).mockClear();

      await store.updateStatus("o1", OrderStatus.CONFIRMED);
      await store.fetchPendingCount();

      expect(ordersApi.searchOrders).not.toHaveBeenCalledWith({ page: 1, delivery: "pickup" });
    });

    it("rethrows a failed update without refetching", async () => {
      const failure = new Error("Invalid transition");
      vi.mocked(ordersApi.updateOrderStatus).mockRejectedValue(failure);
      const store = useAllOrdersStore();

      await expect(store.updateStatus("o1", OrderStatus.COMPLETED)).rejects.toBe(failure);

      expect(ordersApi.searchOrders).not.toHaveBeenCalled();
    });
  });

  describe("$reset", () => {
    it("clears every order list and count when every store is reset", async () => {
      serveSearch(2, pageOf([order("o1")], 1, 9));
      const store = useAllOrdersStore();
      await store.search({ page: 1 });
      await store.fetchTotalCount();
      await store.fetchPendingCount();
      await store.fetchRecent(5);

      resetAllStores();

      expect(store.searchResult).toBeNull();
      expect(store.totalCount).toBeNull();
      expect(store.pendingCount).toBeNull();
      expect(store.recentOrders).toBeNull();
    });
  });
});
