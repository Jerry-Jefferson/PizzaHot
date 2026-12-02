import { createPinia, setActivePinia } from "pinia";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import * as ordersApi from "@/services/api/orders";
import { useAdminOrdersStore } from "@/stores/admin-orders";
import { resetAllStores } from "@/stores/reset-stores";
import { type Order, type OrderSearchQuery, OrderStatus } from "@/types/order.types";
import type { Paginated } from "@/types/pagination.types";
import { CUSTOMER_ORDERS_PAGE_SIZE } from "@/utils/constants/order.constants";

vi.mock("@/services/api/orders", () => ({
  searchOrders: vi.fn(),
  getOrdersByUser: vi.fn(),
  updateOrderStatus: vi.fn(),
}));

const order = (id: string, status: OrderStatus = OrderStatus.PENDING): Order =>
  ({ id, status, userId: "u1", finalPrice: 20 }) as Order;

const pageOf = (data: Order[], page = 1, total = data.length, totalPages = 1): Paginated<Order> => ({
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

describe("admin-orders store", () => {
  describe("search", () => {
    it("loads the orders matching the query", async () => {
      const query = { page: 2, limit: 10, status: OrderStatus.CONFIRMED };
      vi.mocked(ordersApi.searchOrders).mockResolvedValue(pageOf([order("o1")]));
      const store = useAdminOrdersStore();

      const loading = store.search(query);

      expect(store.isSearchLoading).toBe(true);
      await loading;
      expect(ordersApi.searchOrders).toHaveBeenCalledWith(query);
      expect(store.searchResult?.data).toEqual([order("o1")]);
      expect(store.isSearchLoading).toBe(false);
    });

    it("keeps the previous result while the next one loads", async () => {
      vi.mocked(ordersApi.searchOrders).mockResolvedValueOnce(pageOf([order("o1")]));
      const store = useAdminOrdersStore();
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
      const store = useAdminOrdersStore();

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
      const store = useAdminOrdersStore();

      await store.search({ page: 1 });
      await store.search({ page: 2 });

      expect(store.searchError).toBe(failure);
      expect(store.searchResult?.data).toEqual([order("o1")]);
    });
  });

  describe("counts", () => {
    it("reads the total number of orders from a one-order search", async () => {
      vi.mocked(ordersApi.searchOrders).mockResolvedValue(pageOf([order("o1")], 1, 42));
      const store = useAdminOrdersStore();

      await store.fetchTotalCount();

      expect(ordersApi.searchOrders).toHaveBeenCalledWith({ limit: 1 });
      expect(store.totalCount).toBe(42);
    });

    it("reads the pending count from a one-order pending search", async () => {
      serveSearch(3, pageOf([]));
      const store = useAdminOrdersStore();

      const loading = store.fetchPendingCount();

      expect(store.isPendingCountLoading).toBe(true);
      await loading;
      expect(ordersApi.searchOrders).toHaveBeenCalledWith({ status: "pending", limit: 1 });
      expect(store.pendingCount).toBe(3);
      expect(store.isPendingCountLoading).toBe(false);
    });

    it("makes one request when the layout and a view ask for the pending count together", async () => {
      serveSearch(3, pageOf([]));
      const store = useAdminOrdersStore();

      await Promise.all([store.fetchPendingCount(), store.fetchPendingCount()]);

      expect(ordersApi.searchOrders).toHaveBeenCalledOnce();
    });

    it("logs a failed count and keeps it unknown", async () => {
      const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);
      vi.mocked(ordersApi.searchOrders).mockRejectedValue(new Error("Forbidden"));
      const store = useAdminOrdersStore();

      await store.fetchPendingCount();
      await store.fetchTotalCount();

      expect(store.pendingCount).toBeNull();
      expect(store.totalCount).toBeNull();
      expect(consoleError).toHaveBeenCalledTimes(2);
    });
  });

  describe("fetchRecent", () => {
    it("loads the most recent orders", async () => {
      vi.mocked(ordersApi.searchOrders).mockResolvedValue(pageOf([order("o1"), order("o2")]));
      const store = useAdminOrdersStore();

      await store.fetchRecent(5);

      expect(ordersApi.searchOrders).toHaveBeenCalledWith({ limit: 5 });
      expect(store.recentOrders).toEqual([order("o1"), order("o2")]);
    });

    it("stores the error when the recent orders fail to load", async () => {
      const failure = new Error("Network Error");
      vi.mocked(ordersApi.searchOrders).mockRejectedValue(failure);
      const store = useAdminOrdersStore();

      await store.fetchRecent(5);

      expect(store.recentError).toBe(failure);
      expect(store.recentOrders).toBeNull();
      expect(store.isRecentLoading).toBe(false);
    });
  });

  describe("customer orders", () => {
    it("loads the first page of a customer's orders", async () => {
      vi.mocked(ordersApi.getOrdersByUser).mockResolvedValue(pageOf([order("o1")], 1, 6, 2));
      const store = useAdminOrdersStore();

      const loading = store.loadCustomerOrders("u1");

      expect(store.isCustomerLoading).toBe(true);
      await loading;
      expect(ordersApi.getOrdersByUser).toHaveBeenCalledWith("u1", {
        page: 1,
        limit: CUSTOMER_ORDERS_PAGE_SIZE,
      });
      expect(store.customerOrders).toEqual([order("o1")]);
      expect(store.customerTotal).toBe(6);
      expect(store.hasMoreCustomerOrders).toBe(true);
      expect(store.isCustomerLoading).toBe(false);
    });

    it("appends the next page and stops offering more on the last one", async () => {
      vi.mocked(ordersApi.getOrdersByUser)
        .mockResolvedValueOnce(pageOf([order("o1")], 1, 2, 2))
        .mockResolvedValueOnce(pageOf([order("o2")], 2, 2, 2));
      const store = useAdminOrdersStore();
      await store.loadCustomerOrders("u1");

      await store.loadMoreCustomerOrders();

      expect(ordersApi.getOrdersByUser).toHaveBeenLastCalledWith("u1", {
        page: 2,
        limit: CUSTOMER_ORDERS_PAGE_SIZE,
      });
      expect(store.customerOrders).toEqual([order("o1"), order("o2")]);
      expect(store.hasMoreCustomerOrders).toBe(false);
    });

    it("does nothing when there are no more pages", async () => {
      vi.mocked(ordersApi.getOrdersByUser).mockResolvedValue(pageOf([order("o1")]));
      const store = useAdminOrdersStore();
      await store.loadCustomerOrders("u1");

      await store.loadMoreCustomerOrders();

      expect(ordersApi.getOrdersByUser).toHaveBeenCalledOnce();
    });

    it("rethrows a failed load-more and keeps the loaded orders", async () => {
      const failure = new Error("Network Error");
      vi.mocked(ordersApi.getOrdersByUser)
        .mockResolvedValueOnce(pageOf([order("o1")], 1, 2, 2))
        .mockRejectedValueOnce(failure);
      const store = useAdminOrdersStore();
      await store.loadCustomerOrders("u1");

      await expect(store.loadMoreCustomerOrders()).rejects.toBe(failure);

      expect(store.customerOrders).toEqual([order("o1")]);
      expect(store.hasMoreCustomerOrders).toBe(true);
    });

    it("stores the error when the first page fails", async () => {
      const failure = new Error("Network Error");
      vi.mocked(ordersApi.getOrdersByUser).mockRejectedValue(failure);
      const store = useAdminOrdersStore();

      await store.loadCustomerOrders("u1");

      expect(store.customerError).toBe(failure);
      expect(store.customerOrders).toEqual([]);
      expect(store.isCustomerLoading).toBe(false);
    });

    it("clears the previous customer's orders and ignores their late response", async () => {
      const firstCustomer = deferred<Paginated<Order>>();
      vi.mocked(ordersApi.getOrdersByUser)
        .mockResolvedValueOnce(pageOf([order("old")]))
        .mockReturnValueOnce(firstCustomer.promise)
        .mockResolvedValueOnce(pageOf([order("o2")]));
      const store = useAdminOrdersStore();
      await store.loadCustomerOrders("u0");

      const firstLoading = store.loadCustomerOrders("u1");

      expect(store.customerOrders).toEqual([]);
      await store.loadCustomerOrders("u2");
      firstCustomer.resolve(pageOf([order("o1")]));
      await firstLoading;

      expect(store.customerOrders).toEqual([order("o2")]);
    });

    it("drops a load-more page that answers after another customer was opened", async () => {
      const morePage = deferred<Paginated<Order>>();
      vi.mocked(ordersApi.getOrdersByUser)
        .mockResolvedValueOnce(pageOf([order("o1")], 1, 2, 2))
        .mockReturnValueOnce(morePage.promise)
        .mockResolvedValueOnce(pageOf([order("o9")]));
      const store = useAdminOrdersStore();
      await store.loadCustomerOrders("u1");

      const loadingMore = store.loadMoreCustomerOrders();
      await store.loadCustomerOrders("u2");
      morePage.resolve(pageOf([order("o2")], 2, 2, 2));
      await loadingMore;

      expect(store.customerOrders).toEqual([order("o9")]);
    });
  });

  describe("updateStatus", () => {
    it("replaces the order everywhere, then refetches the search and the pending count", async () => {
      const updated = order("o1", OrderStatus.CONFIRMED);
      vi.mocked(ordersApi.updateOrderStatus).mockResolvedValue(updated);
      vi.mocked(ordersApi.getOrdersByUser).mockResolvedValue(pageOf([order("o1"), order("o2")]));
      serveSearch(4, pageOf([order("o1"), order("o2")]));
      const store = useAdminOrdersStore();
      await store.search({ page: 1, delivery: "pickup" });
      await store.fetchRecent(5);
      await store.loadCustomerOrders("u1");
      const refetchedSearch = deferred<Paginated<Order>>();
      vi.mocked(ordersApi.searchOrders).mockClear();
      vi.mocked(ordersApi.searchOrders).mockImplementation((query: OrderSearchQuery = {}) =>
        query.limit === 1
          ? Promise.resolve(pageOf([], 1, 3))
          : refetchedSearch.promise
      );

      const updating = store.updateStatus("o1", OrderStatus.CONFIRMED);
      await vi.waitFor(() => {
        expect(ordersApi.searchOrders).toHaveBeenCalledTimes(2);
      });

      expect(store.customerOrders).toEqual([updated, order("o2")]);
      expect(store.recentOrders).toEqual([updated, order("o2")]);
      expect(store.searchResult?.data).toEqual([updated, order("o2")]);
      expect(ordersApi.searchOrders).toHaveBeenCalledWith({ page: 1, delivery: "pickup" });
      refetchedSearch.resolve(pageOf([order("o2")]));
      await expect(updating).resolves.toEqual(updated);
      expect(store.searchResult?.data).toEqual([order("o2")]);
      expect(store.pendingCount).toBe(3);
    });

    it("rethrows a failed update without refetching", async () => {
      const failure = new Error("Invalid transition");
      vi.mocked(ordersApi.updateOrderStatus).mockRejectedValue(failure);
      const store = useAdminOrdersStore();

      await expect(store.updateStatus("o1", OrderStatus.COMPLETED)).rejects.toBe(failure);

      expect(ordersApi.searchOrders).not.toHaveBeenCalled();
    });
  });

  describe("$reset", () => {
    it("clears every admin order list and count when every store is reset", async () => {
      serveSearch(2, pageOf([order("o1")], 1, 9));
      vi.mocked(ordersApi.getOrdersByUser).mockResolvedValue(pageOf([order("o1")], 1, 2, 2));
      const store = useAdminOrdersStore();
      await store.search({ page: 1 });
      await store.fetchTotalCount();
      await store.fetchPendingCount();
      await store.fetchRecent(5);
      await store.loadCustomerOrders("u1");

      resetAllStores();

      expect(store.searchResult).toBeNull();
      expect(store.totalCount).toBeNull();
      expect(store.pendingCount).toBeNull();
      expect(store.recentOrders).toBeNull();
      expect(store.customerOrders).toEqual([]);
      expect(store.hasMoreCustomerOrders).toBe(false);
    });

    it("does not offer to load more for the previous session's customer", async () => {
      vi.mocked(ordersApi.getOrdersByUser).mockResolvedValue(pageOf([order("o1")], 1, 2, 2));
      const store = useAdminOrdersStore();
      await store.loadCustomerOrders("u1");
      store.$reset();

      await store.loadMoreCustomerOrders();

      expect(ordersApi.getOrdersByUser).toHaveBeenCalledOnce();
    });
  });
});
