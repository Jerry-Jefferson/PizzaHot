<script setup lang="ts">
import { storeToRefs } from "pinia";
import { computed, watch } from "vue";

import AdminKpiCard from "@/components/admin/AdminKpiCard.vue";
import RecentOrdersCard from "@/components/admin/RecentOrdersCard.vue";
import { useAdminOrdersStore } from "@/stores/admin-orders";
import { useAnalyticsStore } from "@/stores/analytics";
import { useUsersStore } from "@/stores/users";
import { RECENT_ORDERS_LIMIT } from "@/utils/constants/order.constants";
import { logError } from "@/utils/logger";

const today = new Date();

const usersStore = useUsersStore();
const { customersCount, isCustomersCountLoading, byId: customers } = storeToRefs(usersStore);
usersStore.fetchCustomersCount().catch(logError("Customers count load"));
const adminOrders = useAdminOrdersStore();
const { pendingCount, isPendingCountLoading, recentOrders, isRecentLoading, recentError } =
  storeToRefs(adminOrders);
adminOrders.fetchPendingCount().catch(logError("Pending orders count load"));
const analytics = useAnalyticsStore();
const { popularPizza, isPopularPizzaLoading, popularPizzaError } = storeToRefs(analytics);
analytics
  .fetchPopularPizza(today.getMonth() + 1, today.getFullYear())
  .catch(logError("Popular pizza load"));
function loadRecentOrders(): Promise<void> {
  return adminOrders.fetchRecent(RECENT_ORDERS_LIMIT);
}

loadRecentOrders().catch(logError("Recent orders load"));

const orders = computed(() => recentOrders.value ?? []);
const customerIds = computed(() => orders.value.map((order) => order.userId));
watch(customerIds, usersStore.ensureUsers, { immediate: true });

const popularPizzaName = computed(() => {
  if (popularPizzaError.value !== null) {
    return null;
  }
  return popularPizza.value?.pizzaName ?? "No orders yet";
});

const popularPizzaCaption = computed(() => {
  const orderCount = popularPizza.value?.orderCount;
  if (orderCount === undefined) {
    return undefined;
  }
  return orderCount === 1 ? "1 order" : `${String(orderCount)} orders`;
});
</script>

<template>
  <section class="flex flex-col gap-6">
    <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      <AdminKpiCard
        label="Customers"
        icon="pi pi-users"
        tone="info"
        :value="customersCount"
        :loading="isCustomersCountLoading && customersCount === null"
        data-test="kpi-customers"
      />
      <AdminKpiCard
        label="Pending orders"
        icon="pi pi-clock"
        tone="warning"
        :value="pendingCount"
        :loading="isPendingCountLoading && pendingCount === null"
        data-test="kpi-pending"
      />
      <AdminKpiCard
        label="Most popular this month"
        icon="pi pi-star"
        tone="success"
        :value="popularPizzaName"
        :caption="popularPizzaCaption"
        :loading="isPopularPizzaLoading"
        data-test="kpi-popular"
      />
    </div>

    <RecentOrdersCard
      :orders="orders"
      :customers="customers"
      :loading="isRecentLoading && recentOrders === null"
      :error="recentError !== null"
      @retry="loadRecentOrders"
    />
  </section>
</template>
