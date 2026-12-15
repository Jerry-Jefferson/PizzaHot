import { acceptHMRUpdate, defineStore } from "pinia";
import { ref } from "vue";

import * as ordersApi from "@/services/api/orders";
import { type Order, type OrderSearchQuery, OrderStatus } from "@/types/order.types";
import type { Paginated } from "@/types/pagination.types";
import { logError } from "@/utils/logger";

import { createLatestRequest } from "./helpers/latest-request";
import { createTotalLoader } from "./helpers/load-total";
import { registerStoreReset } from "./helpers/reset-stores";
import { useUserOrdersStore } from "./user-orders";

const TOTAL_COUNT_QUERY: OrderSearchQuery = { limit: 1 };
const PENDING_COUNT_QUERY: OrderSearchQuery = { status: OrderStatus.PENDING, limit: 1 };

function replaceOrder(orders: Order[], updated: Order): Order[] {
  return orders.map((order) => (order.id === updated.id ? updated : order));
}

export const useAllOrdersStore = defineStore("all-orders", () => {
  const userOrders = useUserOrdersStore();

  const searchResult = ref<Paginated<Order> | null>(null);
  const isSearchLoading = ref(false);
  const searchError = ref<unknown>(null);
  const totalCount = ref<number | null>(null);
  const isTotalCountLoading = ref(false);
  const pendingCount = ref<number | null>(null);
  const isPendingCountLoading = ref(false);
  const recentOrders = ref<Order[] | null>(null);
  const isRecentLoading = ref(false);
  const recentError = ref<unknown>(null);

  const searchRequest = createLatestRequest({ isLoading: isSearchLoading, error: searchError });
  const recentRequest = createLatestRequest({ isLoading: isRecentLoading, error: recentError });
  const totalCountLoader = createTotalLoader({
    request: () => ordersApi.searchOrders(TOTAL_COUNT_QUERY),
    total: totalCount,
    context: "Orders total count",
    isLoading: isTotalCountLoading,
  });
  const pendingCountLoader = createTotalLoader({
    request: () => ordersApi.searchOrders(PENDING_COUNT_QUERY),
    total: pendingCount,
    context: "Pending orders count",
    isLoading: isPendingCountLoading,
  });

  function search(query: OrderSearchQuery): Promise<void> {
    return searchRequest.run(
      () => ordersApi.searchOrders(query),
      (result) => {
        searchResult.value = result;
      }
    );
  }

  function fetchTotalCount(): Promise<void> {
    return totalCountLoader.load();
  }

  function fetchPendingCount(): Promise<void> {
    return pendingCountLoader.load();
  }

  function fetchRecent(limit: number): Promise<void> {
    return recentRequest.run(
      () => ordersApi.searchOrders({ limit }),
      (result) => {
        recentOrders.value = result.data;
      }
    );
  }

  async function updateStatus(id: string, status: OrderStatus): Promise<Order> {
    const updated = await ordersApi.updateOrderStatus(id, status);
    userOrders.replaceOrder(updated);
    if (recentOrders.value) {
      recentOrders.value = replaceOrder(recentOrders.value, updated);
    }
    if (searchResult.value) {
      searchResult.value = {
        ...searchResult.value,
        data: replaceOrder(searchResult.value.data, updated),
      };
    }
    fetchPendingCount().catch(logError("Pending orders count refresh"));
    return updated;
  }

  function $reset(): void {
    searchRequest.cancel();
    recentRequest.cancel();
    totalCountLoader.cancel();
    pendingCountLoader.cancel();
    searchResult.value = null;
    searchError.value = null;
    totalCount.value = null;
    pendingCount.value = null;
    recentOrders.value = null;
    recentError.value = null;
  }

  registerStoreReset("all-orders", $reset);

  return {
    searchResult,
    isSearchLoading,
    searchError,
    totalCount,
    isTotalCountLoading,
    pendingCount,
    isPendingCountLoading,
    recentOrders,
    isRecentLoading,
    recentError,
    search,
    fetchTotalCount,
    fetchPendingCount,
    fetchRecent,
    updateStatus,
    $reset,
  };
});

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(useAllOrdersStore, import.meta.hot));
}
