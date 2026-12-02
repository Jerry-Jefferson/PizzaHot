import { acceptHMRUpdate, defineStore } from "pinia";
import { computed, ref } from "vue";

import * as ordersApi from "@/services/api/orders";
import { type Order, type OrderSearchQuery, OrderStatus } from "@/types/order.types";
import type { Paginated } from "@/types/pagination.types";
import { CUSTOMER_ORDERS_PAGE_SIZE } from "@/utils/constants/order.constants";
import { logError } from "@/utils/logger";

import { registerStoreReset } from "./reset-stores";

const TOTAL_COUNT_QUERY: OrderSearchQuery = { limit: 1 };
const PENDING_COUNT_QUERY: OrderSearchQuery = { status: OrderStatus.PENDING, limit: 1 };

function replaceOrder(orders: Order[], updated: Order): Order[] {
  return orders.map((order) => (order.id === updated.id ? updated : order));
}

export const useAdminOrdersStore = defineStore("admin-orders", () => {
  const searchResult = ref<Paginated<Order> | null>(null);
  const isSearchLoading = ref(false);
  const searchError = ref<unknown>(null);
  const totalCount = ref<number | null>(null);
  const pendingCount = ref<number | null>(null);
  const isPendingCountLoading = ref(false);
  const recentOrders = ref<Order[] | null>(null);
  const isRecentLoading = ref(false);
  const recentError = ref<unknown>(null);
  const customerOrders = ref<Order[]>([]);
  const customerPage = ref(0);
  const customerTotalPages = ref(0);
  const customerTotal = ref<number | null>(null);
  const isCustomerLoading = ref(false);
  const customerError = ref<unknown>(null);

  const hasMoreCustomerOrders = computed(() => customerPage.value < customerTotalPages.value);

  let lastSearchQuery: OrderSearchQuery | null = null;
  let latestSearchRequest: object | null = null;
  let latestRecentRequest: object | null = null;
  let customerRequest: object | null = null;
  let customerId: string | null = null;
  let pendingCountRequest: Promise<void> | null = null;

  async function search(query: OrderSearchQuery): Promise<void> {
    const request = {};
    lastSearchQuery = query;
    latestSearchRequest = request;
    // Filters, paging and status refetches overlap; only the latest request may write state.
    const isLatest = (): boolean => request === latestSearchRequest;
    isSearchLoading.value = true;
    searchError.value = null;
    try {
      const result = await ordersApi.searchOrders(query);
      if (isLatest()) {
        searchResult.value = result;
      }
    } catch (error) {
      if (isLatest()) {
        searchError.value = error;
      }
    } finally {
      if (isLatest()) {
        isSearchLoading.value = false;
      }
    }
  }

  async function fetchTotalCount(): Promise<void> {
    try {
      totalCount.value = (await ordersApi.searchOrders(TOTAL_COUNT_QUERY)).total;
    } catch (error) {
      logError("Orders total count")(error);
    }
  }

  async function loadPendingCount(): Promise<void> {
    isPendingCountLoading.value = true;
    try {
      pendingCount.value = (await ordersApi.searchOrders(PENDING_COUNT_QUERY)).total;
    } catch (error) {
      logError("Pending orders count")(error);
    } finally {
      isPendingCountLoading.value = false;
      pendingCountRequest = null;
    }
  }

  function fetchPendingCount(): Promise<void> {
    pendingCountRequest ??= loadPendingCount();
    return pendingCountRequest;
  }

  async function fetchRecent(limit: number): Promise<void> {
    const request = {};
    latestRecentRequest = request;
    const isLatest = (): boolean => request === latestRecentRequest;
    isRecentLoading.value = true;
    recentError.value = null;
    try {
      const result = await ordersApi.searchOrders({ limit });
      if (isLatest()) {
        recentOrders.value = result.data;
      }
    } catch (error) {
      if (isLatest()) {
        recentError.value = error;
      }
    } finally {
      if (isLatest()) {
        isRecentLoading.value = false;
      }
    }
  }

  async function fetchCustomerPage(userId: string, page: number): Promise<Paginated<Order>> {
    return ordersApi.getOrdersByUser(userId, { page, limit: CUSTOMER_ORDERS_PAGE_SIZE });
  }

  async function loadCustomerOrders(userId: string): Promise<void> {
    const request = {};
    customerRequest = request;
    customerId = userId;
    // Switching customers outpaces responses; only the latest customer's orders may be shown.
    const isLatest = (): boolean => request === customerRequest;
    customerOrders.value = [];
    customerPage.value = 0;
    customerTotalPages.value = 0;
    customerTotal.value = null;
    isCustomerLoading.value = true;
    customerError.value = null;
    try {
      const firstPage = await fetchCustomerPage(userId, 1);
      if (isLatest()) {
        customerOrders.value = firstPage.data;
        customerPage.value = firstPage.page;
        customerTotalPages.value = firstPage.totalPages;
        customerTotal.value = firstPage.total;
      }
    } catch (error) {
      if (isLatest()) {
        customerError.value = error;
      }
    } finally {
      if (isLatest()) {
        isCustomerLoading.value = false;
      }
    }
  }

  async function loadMoreCustomerOrders(): Promise<void> {
    const request = customerRequest;
    const userId = customerId;
    if (userId === null || !hasMoreCustomerOrders.value) {
      return;
    }
    const nextPage = await fetchCustomerPage(userId, customerPage.value + 1);
    if (request === customerRequest) {
      customerOrders.value = [...customerOrders.value, ...nextPage.data];
      customerPage.value = nextPage.page;
      customerTotalPages.value = nextPage.totalPages;
      customerTotal.value = nextPage.total;
    }
  }

  async function updateStatus(id: string, status: OrderStatus): Promise<Order> {
    const updated = await ordersApi.updateOrderStatus(id, status);
    customerOrders.value = replaceOrder(customerOrders.value, updated);
    if (recentOrders.value) {
      recentOrders.value = replaceOrder(recentOrders.value, updated);
    }
    if (searchResult.value) {
      searchResult.value = {
        ...searchResult.value,
        data: replaceOrder(searchResult.value.data, updated),
      };
    }
    await Promise.all([
      lastSearchQuery ? search(lastSearchQuery) : Promise.resolve(),
      fetchPendingCount(),
    ]);
    return updated;
  }

  function $reset(): void {
    lastSearchQuery = null;
    latestSearchRequest = null;
    latestRecentRequest = null;
    customerRequest = null;
    customerId = null;
    pendingCountRequest = null;
    searchResult.value = null;
    isSearchLoading.value = false;
    searchError.value = null;
    totalCount.value = null;
    pendingCount.value = null;
    isPendingCountLoading.value = false;
    recentOrders.value = null;
    isRecentLoading.value = false;
    recentError.value = null;
    customerOrders.value = [];
    customerPage.value = 0;
    customerTotalPages.value = 0;
    customerTotal.value = null;
    isCustomerLoading.value = false;
    customerError.value = null;
  }

  registerStoreReset("admin-orders", $reset);

  return {
    searchResult,
    isSearchLoading,
    searchError,
    totalCount,
    pendingCount,
    isPendingCountLoading,
    recentOrders,
    isRecentLoading,
    recentError,
    customerOrders,
    customerPage,
    customerTotalPages,
    customerTotal,
    isCustomerLoading,
    customerError,
    hasMoreCustomerOrders,
    search,
    fetchTotalCount,
    fetchPendingCount,
    fetchRecent,
    loadCustomerOrders,
    loadMoreCustomerOrders,
    updateStatus,
    $reset,
  };
});

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(useAdminOrdersStore, import.meta.hot));
}
