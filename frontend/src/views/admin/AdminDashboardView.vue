<script setup lang="ts">
import { storeToRefs } from "pinia";
import { computed } from "vue";
import { useI18n } from "vue-i18n";

import AdminKpiCard from "@/components/admin/AdminKpiCard.vue";
import RecentOrdersCard from "@/components/admin/RecentOrdersCard.vue";
import { useOrderCustomers } from "@/composables/orders/useOrderCustomers";
import { useAllOrdersStore } from "@/stores/all-orders";
import { useAnalyticsStore } from "@/stores/analytics";
import { useUsersStore } from "@/stores/users";
import { RECENT_ORDERS_LIMIT } from "@/utils/constants/order.constants";
import { logError } from "@/utils/logger";

const { t } = useI18n();

const today = new Date();

const usersStore = useUsersStore();
const { customersCount, isCustomersCountLoading } = storeToRefs(usersStore);
usersStore.fetchCustomersCount().catch(logError("Customers count load"));
const allOrders = useAllOrdersStore();
const { pendingCount, isPendingCountLoading, recentOrders, isRecentLoading, recentError } =
  storeToRefs(allOrders);
allOrders.fetchPendingCount().catch(logError("Pending orders count load"));
const analytics = useAnalyticsStore();
const { popularPizza, isPopularPizzaLoading, popularPizzaError } = storeToRefs(analytics);
analytics
  .fetchPopularPizza(today.getMonth() + 1, today.getFullYear())
  .catch(logError("Popular pizza load"));
function loadRecentOrders(): Promise<void> {
  return allOrders.fetchRecent(RECENT_ORDERS_LIMIT);
}

loadRecentOrders().catch(logError("Recent orders load"));

const orders = computed(() => recentOrders.value ?? []);
const { customers } = useOrderCustomers(orders);

const popularPizzaName = computed(() => {
  if (popularPizzaError.value !== null) {
    return null;
  }
  return popularPizza.value?.pizzaName ?? t("admin.common.noOrdersYet");
});

const popularPizzaCaption = computed(() => {
  const orderCount = popularPizza.value?.orderCount;
  if (orderCount === undefined) {
    return undefined;
  }
  return t("common.count.orders", orderCount);
});
</script>

<template>
  <section class="flex flex-col gap-6">
    <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      <AdminKpiCard
        :label="t('admin.dashboard.kpi.customers')"
        icon="pi pi-users"
        tone="info"
        :value="customersCount"
        :loading="isCustomersCountLoading && customersCount === null"
        data-test="kpi-customers"
      />
      <AdminKpiCard
        :label="t('admin.dashboard.kpi.pendingOrders')"
        icon="pi pi-clock"
        tone="warning"
        :value="pendingCount"
        :loading="isPendingCountLoading && pendingCount === null"
        data-test="kpi-pending"
      />
      <AdminKpiCard
        :label="t('admin.dashboard.kpi.mostPopular')"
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
