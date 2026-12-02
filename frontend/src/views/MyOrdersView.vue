<script setup lang="ts">
import { storeToRefs } from "pinia";
import Skeleton from "primevue/skeleton";
import { computed, watch } from "vue";
import { RouterLink, useRoute, useRouter } from "vue-router";

import BaseButton from "@/components/base/BaseButton.vue";
import BaseEmptyState from "@/components/base/BaseEmptyState.vue";
import BasePagination from "@/components/base/BasePagination.vue";
import IconCircle from "@/components/icon/IconCircle.vue";
import OrderListCard from "@/components/order/OrderListCard.vue";
import { usePolling } from "@/composables/common/usePolling";
import { useMyOrdersStore } from "@/stores/my-orders";
import { MY_ORDERS_PAGE_SIZE, ORDER_POLL_INTERVAL_MS } from "@/utils/constants/order.constants";
import { ROUTES } from "@/utils/constants/routes.constants";
import { logError } from "@/utils/logger";

const route = useRoute();
const router = useRouter();

const page = computed({
  get: () => {
    const value = Number(route.query.page);
    return Number.isInteger(value) && value > 1 ? value : 1;
  },
  set: (value: number) => {
    router
      .push({ query: { ...route.query, page: value > 1 ? String(value) : undefined } })
      .catch(logError("My orders page navigation"));
  },
});

const myOrders = useMyOrdersStore();
const { page: ordersPage, isListLoading, listError, hasActiveOrders } = storeToRefs(myOrders);

function loadOrders(): Promise<void> {
  return myOrders.fetchList({ page: page.value, limit: MY_ORDERS_PAGE_SIZE });
}

watch(page, loadOrders, { immediate: true });
usePolling(loadOrders, () => (hasActiveOrders.value ? ORDER_POLL_INTERVAL_MS : false));

const orders = computed(() => ordersPage.value?.data ?? []);
const totalPages = computed(() => ordersPage.value?.totalPages ?? 0);
const isPending = computed(() => isListLoading.value && ordersPage.value === null);
const hasLoadError = computed(() => listError.value !== null && ordersPage.value === null);
const isEmpty = computed(
  () => ordersPage.value !== null && listError.value === null && orders.value.length === 0
);
</script>

<template>
  <section class="mx-auto flex w-full max-w-3xl flex-col gap-6">
    <h1 class="text-page-title">My Orders</h1>

    <div
      v-if="isPending"
      class="flex flex-col gap-3"
      aria-hidden="true"
      data-test="orders-skeleton"
    >
      <Skeleton v-for="index in 3" :key="index" height="8.5rem" border-radius="1rem" />
    </div>

    <BaseEmptyState
      v-else-if="hasLoadError"
      icon="pi pi-exclamation-circle"
      title="Couldn't load your orders"
      description="Please check your connection and try again."
    >
      <template #actions>
        <BaseButton variant="secondary" label="Try again" @click="loadOrders" />
      </template>
    </BaseEmptyState>

    <div
      v-else-if="isEmpty"
      class="flex flex-col items-center gap-3 px-4 py-16 text-center"
      data-test="orders-empty"
    >
      <IconCircle icon="pi pi-clipboard" />
      <h2 class="text-label font-bold">No orders yet</h2>
      <p class="max-w-sm text-muted-foreground">
        Once you place an order, you'll be able to track it here.
      </p>
      <RouterLink
        :to="{ name: ROUTES.HOME.NAME }"
        class="mt-2 inline-flex h-10 items-center gap-2 rounded-control bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover"
      >
        Browse menu
      </RouterLink>
    </div>

    <template v-else>
      <ul class="flex flex-col gap-3">
        <li v-for="order in orders" :key="order.id">
          <OrderListCard :order="order" />
        </li>
      </ul>
      <BasePagination v-model:page="page" :total-pages="totalPages" />
    </template>
  </section>
</template>
