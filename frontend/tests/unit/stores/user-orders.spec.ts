import { createPinia, setActivePinia } from "pinia";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import * as ordersApi from "@/services/api/orders";
import { resetAllStores } from "@/stores/helpers/reset-stores";
import { useUserOrdersStore } from "@/stores/user-orders";
import { type Order, OrderStatus } from "@/types/order.types";
import type { Paginated } from "@/types/pagination.types";
import { CUSTOMER_ORDERS_PAGE_SIZE } from "@/utils/constants/order.constants";

vi.mock("@/services/api/orders", () => ({
  getOrdersByUser: vi.fn(),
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

beforeEach(() => {
  setActivePinia(createPinia());
  vi.resetAllMocks();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("user-orders store", () => {
  describe("fetchList and fetchMore", () => {
    it("loads the first page of a user's orders", async () => {
      vi.mocked(ordersApi.getOrdersByUser).mockResolvedValue(pageOf([order("o1")], 1, 6, 2));
      const store = useUserOrdersStore();

      const loading = store.fetchList("u1");

      expect(store.isListLoading).toBe(true);
      await loading;
      expect(ordersApi.getOrdersByUser).toHaveBeenCalledWith("u1", {
        page: 1,
        limit: CUSTOMER_ORDERS_PAGE_SIZE,
      });
      expect(store.orders).toEqual([order("o1")]);
      expect(store.total).toBe(6);
      expect(store.hasMore).toBe(true);
      expect(store.isListLoading).toBe(false);
    });

    it("appends the next page and stops offering more on the last one", async () => {
      vi.mocked(ordersApi.getOrdersByUser)
        .mockResolvedValueOnce(pageOf([order("o1")], 1, 2, 2))
        .mockResolvedValueOnce(pageOf([order("o2")], 2, 2, 2));
      const store = useUserOrdersStore();
      await store.fetchList("u1");

      await store.fetchMore();

      expect(ordersApi.getOrdersByUser).toHaveBeenLastCalledWith("u1", {
        page: 2,
        limit: CUSTOMER_ORDERS_PAGE_SIZE,
      });
      expect(store.orders).toEqual([order("o1"), order("o2")]);
      expect(store.hasMore).toBe(false);
    });

    it("fetches the next page once when load-more is triggered twice", async () => {
      const morePage = deferred<Paginated<Order>>();
      vi.mocked(ordersApi.getOrdersByUser)
        .mockResolvedValueOnce(pageOf([order("o1")], 1, 3, 3))
        .mockReturnValueOnce(morePage.promise);
      const store = useUserOrdersStore();
      await store.fetchList("u1");

      const first = store.fetchMore();
      const second = store.fetchMore();
      morePage.resolve(pageOf([order("o2")], 2, 3, 3));
      await Promise.all([first, second]);

      expect(ordersApi.getOrdersByUser).toHaveBeenCalledTimes(2);
      expect(store.orders).toEqual([order("o1"), order("o2")]);
    });

    it("sets the load-more flag while the next page is in flight", async () => {
      const morePage = deferred<Paginated<Order>>();
      vi.mocked(ordersApi.getOrdersByUser)
        .mockResolvedValueOnce(pageOf([order("o1")], 1, 2, 2))
        .mockReturnValueOnce(morePage.promise);
      const store = useUserOrdersStore();
      await store.fetchList("u1");

      const loadingMore = store.fetchMore();
      const flagWhileInFlight = store.isLoadingMore;
      morePage.resolve(pageOf([order("o2")], 2, 2, 2));
      await loadingMore;

      expect(flagWhileInFlight).toBe(true);
      expect(store.isLoadingMore).toBe(false);
    });

    it("allows another load-more after a failed one", async () => {
      vi.mocked(ordersApi.getOrdersByUser)
        .mockResolvedValueOnce(pageOf([order("o1")], 1, 2, 2))
        .mockRejectedValueOnce(new Error("Network Error"))
        .mockResolvedValueOnce(pageOf([order("o2")], 2, 2, 2));
      const store = useUserOrdersStore();
      await store.fetchList("u1");
      await store.fetchMore().catch(() => undefined);

      await store.fetchMore();

      expect(store.isLoadingMore).toBe(false);
      expect(store.orders).toEqual([order("o1"), order("o2")]);
    });

    it("lets the next user load more while the previous user's page is in flight", async () => {
      const staleMorePage = deferred<Paginated<Order>>();
      vi.mocked(ordersApi.getOrdersByUser)
        .mockResolvedValueOnce(pageOf([order("o1")], 1, 2, 2))
        .mockReturnValueOnce(staleMorePage.promise)
        .mockResolvedValueOnce(pageOf([order("o8")], 1, 2, 2))
        .mockResolvedValueOnce(pageOf([order("o9")], 2, 2, 2));
      const store = useUserOrdersStore();
      await store.fetchList("u1");
      const staleLoadingMore = store.fetchMore();
      await store.fetchList("u2");

      await store.fetchMore();
      staleMorePage.resolve(pageOf([order("o2")], 2, 2, 2));
      await staleLoadingMore;

      expect(ordersApi.getOrdersByUser).toHaveBeenLastCalledWith("u2", {
        page: 2,
        limit: CUSTOMER_ORDERS_PAGE_SIZE,
      });
      expect(store.orders).toEqual([order("o8"), order("o9")]);
      expect(store.isLoadingMore).toBe(false);
    });

    it("does nothing when there are no more pages", async () => {
      vi.mocked(ordersApi.getOrdersByUser).mockResolvedValue(pageOf([order("o1")]));
      const store = useUserOrdersStore();
      await store.fetchList("u1");

      await store.fetchMore();

      expect(ordersApi.getOrdersByUser).toHaveBeenCalledOnce();
    });

    it("rethrows a failed load-more and keeps the loaded orders", async () => {
      const failure = new Error("Network Error");
      vi.mocked(ordersApi.getOrdersByUser)
        .mockResolvedValueOnce(pageOf([order("o1")], 1, 2, 2))
        .mockRejectedValueOnce(failure);
      const store = useUserOrdersStore();
      await store.fetchList("u1");

      await expect(store.fetchMore()).rejects.toBe(failure);

      expect(store.orders).toEqual([order("o1")]);
      expect(store.hasMore).toBe(true);
    });

    it("stores the error when the first page fails", async () => {
      const failure = new Error("Network Error");
      vi.mocked(ordersApi.getOrdersByUser).mockRejectedValue(failure);
      const store = useUserOrdersStore();

      await store.fetchList("u1");

      expect(store.listError).toBe(failure);
      expect(store.orders).toEqual([]);
      expect(store.isListLoading).toBe(false);
    });

    it("clears the previous user's orders and ignores their late response", async () => {
      const firstUser = deferred<Paginated<Order>>();
      vi.mocked(ordersApi.getOrdersByUser)
        .mockResolvedValueOnce(pageOf([order("old")]))
        .mockReturnValueOnce(firstUser.promise)
        .mockResolvedValueOnce(pageOf([order("o2")]));
      const store = useUserOrdersStore();
      await store.fetchList("u0");

      const firstLoading = store.fetchList("u1");

      expect(store.orders).toEqual([]);
      await store.fetchList("u2");
      firstUser.resolve(pageOf([order("o1")]));
      await firstLoading;

      expect(store.orders).toEqual([order("o2")]);
    });

    it("drops a load-more page that answers after another user was opened", async () => {
      const morePage = deferred<Paginated<Order>>();
      vi.mocked(ordersApi.getOrdersByUser)
        .mockResolvedValueOnce(pageOf([order("o1")], 1, 2, 2))
        .mockReturnValueOnce(morePage.promise)
        .mockResolvedValueOnce(pageOf([order("o9")]));
      const store = useUserOrdersStore();
      await store.fetchList("u1");

      const loadingMore = store.fetchMore();
      await store.fetchList("u2");
      morePage.resolve(pageOf([order("o2")], 2, 2, 2));
      await loadingMore;

      expect(store.orders).toEqual([order("o9")]);
    });
  });

  describe("replaceOrder", () => {
    it("replaces the matching order and keeps the others", async () => {
      vi.mocked(ordersApi.getOrdersByUser).mockResolvedValue(pageOf([order("o1"), order("o2")]));
      const store = useUserOrdersStore();
      await store.fetchList("u1");

      store.replaceOrder(order("o2", OrderStatus.CONFIRMED));

      expect(store.orders).toEqual([order("o1"), order("o2", OrderStatus.CONFIRMED)]);
    });
  });

  describe("$reset", () => {
    it("clears the loaded orders when every store is reset", async () => {
      vi.mocked(ordersApi.getOrdersByUser).mockResolvedValue(pageOf([order("o1")], 1, 2, 2));
      const store = useUserOrdersStore();
      await store.fetchList("u1");

      resetAllStores();

      expect(store.orders).toEqual([]);
      expect(store.total).toBeNull();
      expect(store.hasMore).toBe(false);
    });

    it("does not load more for the previous session's user", async () => {
      vi.mocked(ordersApi.getOrdersByUser).mockResolvedValue(pageOf([order("o1")], 1, 2, 2));
      const store = useUserOrdersStore();
      await store.fetchList("u1");
      store.$reset();

      await store.fetchMore();

      expect(ordersApi.getOrdersByUser).toHaveBeenCalledOnce();
    });
  });
});
