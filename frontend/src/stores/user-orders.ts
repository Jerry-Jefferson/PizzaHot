import { acceptHMRUpdate, defineStore } from "pinia";
import { computed, ref } from "vue";

import * as ordersApi from "@/services/api/orders";
import type { Order } from "@/types/order.types";
import type { Paginated } from "@/types/pagination.types";
import { CUSTOMER_ORDERS_PAGE_SIZE } from "@/utils/constants/order.constants";

import { createLatestRequest } from "./helpers/latest-request";
import { registerStoreReset } from "./helpers/reset-stores";

type PageInfo = Omit<Paginated<Order>, "data">;

export const useUserOrdersStore = defineStore("user-orders", () => {
  const orders = ref<Order[]>([]);
  const pageInfo = ref<PageInfo | null>(null);
  const isListLoading = ref(false);
  const listError = ref<unknown>(null);
  const isLoadingMore = ref(false);

  const total = computed(() => pageInfo.value?.total ?? null);
  const hasMore = computed(() =>
    pageInfo.value ? pageInfo.value.page < pageInfo.value.totalPages : false
  );

  const listRequest = createLatestRequest({ isLoading: isListLoading, error: listError });
  let userId: string | null = null;
  let loadMoreRequest: Promise<void> | null = null;

  function fetchPage(id: string, page: number): Promise<Paginated<Order>> {
    return ordersApi.getOrdersByUser(id, { page, limit: CUSTOMER_ORDERS_PAGE_SIZE });
  }

  function applyPage({ data, ...info }: Paginated<Order>, loadedOrders: Order[]): void {
    orders.value = [...loadedOrders, ...data];
    pageInfo.value = info;
  }

  function forgetLoadMore(): void {
    loadMoreRequest = null;
    isLoadingMore.value = false;
  }

  function fetchList(id: string): Promise<void> {
    userId = id;
    forgetLoadMore();
    orders.value = [];
    pageInfo.value = null;
    return listRequest.run(
      () => fetchPage(id, 1),
      (firstPage) => {
        applyPage(firstPage, []);
      }
    );
  }

  async function fetchNextPage(id: string, page: number): Promise<void> {
    const isSameUser = listRequest.guard();
    try {
      const nextPage = await fetchPage(id, page);
      if (isSameUser()) {
        applyPage(nextPage, orders.value);
      }
    } finally {
      if (isSameUser()) {
        forgetLoadMore();
      }
    }
  }

  function fetchMore(): Promise<void> {
    if (loadMoreRequest) {
      return loadMoreRequest;
    }
    if (userId === null || !pageInfo.value || !hasMore.value) {
      return Promise.resolve();
    }
    isLoadingMore.value = true;
    loadMoreRequest = fetchNextPage(userId, pageInfo.value.page + 1);
    return loadMoreRequest;
  }

  function replaceOrder(updated: Order): void {
    orders.value = orders.value.map((order) => (order.id === updated.id ? updated : order));
  }

  function $reset(): void {
    listRequest.cancel();
    userId = null;
    forgetLoadMore();
    orders.value = [];
    pageInfo.value = null;
    listError.value = null;
  }

  registerStoreReset("user-orders", $reset);

  return {
    orders,
    pageInfo,
    isListLoading,
    listError,
    isLoadingMore,
    total,
    hasMore,
    fetchList,
    fetchMore,
    replaceOrder,
    $reset,
  };
});

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(useUserOrdersStore, import.meta.hot));
}
