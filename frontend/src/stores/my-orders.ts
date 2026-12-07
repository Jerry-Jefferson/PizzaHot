import { acceptHMRUpdate, defineStore } from "pinia";
import { computed, ref } from "vue";

import * as ordersApi from "@/services/api/orders";
import type { Order } from "@/types/order.types";
import type { Paginated, PaginationQuery } from "@/types/pagination.types";
import { MY_ORDERS_PAGE_SIZE } from "@/utils/constants/order.constants";
import { isFinalOrderStatus } from "@/utils/order";

import { createLatestRequest } from "./helpers/latest-request";
import { createTotalLoader } from "./helpers/load-total";
import { registerStoreReset } from "./helpers/reset-stores";

export const useMyOrdersStore = defineStore("my-orders", () => {
  const page = ref<Paginated<Order> | null>(null);
  const isListLoading = ref(false);
  const listError = ref<unknown>(null);
  const orderCount = ref<number | null>(null);
  const selected = ref<Order | null>(null);
  const isSelectedLoading = ref(false);
  const selectedError = ref<unknown>(null);

  const listRequest = createLatestRequest({ isLoading: isListLoading, error: listError });
  const selectedRequest = createLatestRequest({
    isLoading: isSelectedLoading,
    error: selectedError,
  });

  const hasActiveOrders = computed(
    () => page.value?.data.some((order) => !isFinalOrderStatus(order.status)) ?? false
  );
  const isSelectedActive = computed(
    () => selected.value !== null && !isFinalOrderStatus(selected.value.status)
  );

  function fetchList(query: PaginationQuery): Promise<void> {
    return listRequest.run(
      () =>
        ordersApi.listMyOrders({
          page: query.page ?? 1,
          limit: query.limit ?? MY_ORDERS_PAGE_SIZE,
        }),
      (result) => {
        page.value = result;
      }
    );
  }

  const orderCountLoader = createTotalLoader({
    request: () => ordersApi.listMyOrders({ page: 1, limit: 1 }),
    total: orderCount,
    context: "My orders count",
  });

  function fetchOrderCount(): Promise<void> {
    return orderCountLoader.load();
  }

  function fetchOrder(id: string): Promise<void> {
    if (selected.value?.id !== id) {
      selected.value = null;
    }
    return selectedRequest.run(
      () => ordersApi.getMyOrder(id),
      (result) => {
        selected.value = result;
      }
    );
  }

  function $reset(): void {
    listRequest.cancel();
    orderCountLoader.cancel();
    selectedRequest.cancel();
    page.value = null;
    listError.value = null;
    orderCount.value = null;
    selected.value = null;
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
