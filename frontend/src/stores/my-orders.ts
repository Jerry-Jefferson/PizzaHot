import { acceptHMRUpdate, defineStore } from "pinia";
import { computed, ref } from "vue";

import * as ordersApi from "@/services/api/orders";
import type { Order } from "@/types/order.types";
import type { Paginated, PaginationQuery } from "@/types/pagination.types";
import { MY_ORDERS_PAGE_SIZE } from "@/utils/constants/order.constants";
import { logError } from "@/utils/logger";
import { isFinalOrderStatus } from "@/utils/order";

import { registerStoreReset } from "./reset-stores";

export const useMyOrdersStore = defineStore("my-orders", () => {
  const page = ref<Paginated<Order> | null>(null);
  const isListLoading = ref(false);
  const listError = ref<unknown>(null);
  const orderCount = ref<number | null>(null);
  const selected = ref<Order | null>(null);
  const isSelectedLoading = ref(false);
  const selectedError = ref<unknown>(null);

  let latestListRequest: object | null = null;
  let latestSelectedRequest: object | null = null;

  const hasActiveOrders = computed(
    () => page.value?.data.some((order) => !isFinalOrderStatus(order.status)) ?? false
  );
  const isSelectedActive = computed(
    () => selected.value !== null && !isFinalOrderStatus(selected.value.status)
  );

  async function fetchList(query: PaginationQuery): Promise<void> {
    const request = {};
    latestListRequest = request;
    // Paging and polling overlap; only the latest request may write state.
    const isLatest = (): boolean => request === latestListRequest;
    isListLoading.value = true;
    listError.value = null;
    try {
      const result = await ordersApi.listMyOrders({
        page: query.page ?? 1,
        limit: query.limit ?? MY_ORDERS_PAGE_SIZE,
      });
      if (isLatest()) {
        page.value = result;
      }
    } catch (error) {
      if (isLatest()) {
        listError.value = error;
      }
    } finally {
      if (isLatest()) {
        isListLoading.value = false;
      }
    }
  }

  async function fetchOrderCount(): Promise<void> {
    try {
      const result = await ordersApi.listMyOrders({ page: 1, limit: 1 });
      orderCount.value = result.total;
    } catch (error) {
      logError("My orders count")(error);
    }
  }

  async function fetchOrder(id: string): Promise<void> {
    const request = {};
    latestSelectedRequest = request;
    // Route changes and polling overlap; only the latest request may write state.
    const isLatest = (): boolean => request === latestSelectedRequest;
    if (selected.value?.id !== id) {
      selected.value = null;
    }
    isSelectedLoading.value = true;
    selectedError.value = null;
    try {
      const result = await ordersApi.getMyOrder(id);
      if (isLatest()) {
        selected.value = result;
      }
    } catch (error) {
      if (isLatest()) {
        selectedError.value = error;
      }
    } finally {
      if (isLatest()) {
        isSelectedLoading.value = false;
      }
    }
  }

  function $reset(): void {
    latestListRequest = null;
    latestSelectedRequest = null;
    page.value = null;
    isListLoading.value = false;
    listError.value = null;
    orderCount.value = null;
    selected.value = null;
    isSelectedLoading.value = false;
    selectedError.value = null;
  }

  registerStoreReset("my-orders", $reset);

  return {
    page,
    isListLoading,
    listError,
    orderCount,
    selected,
    isSelectedLoading,
    selectedError,
    hasActiveOrders,
    isSelectedActive,
    fetchList,
    fetchOrderCount,
    fetchOrder,
    $reset,
  };
});

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(useMyOrdersStore, import.meta.hot));
}
