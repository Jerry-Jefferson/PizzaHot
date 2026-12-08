<script setup lang="ts">
import { storeToRefs } from "pinia";
import Skeleton from "primevue/skeleton";
import { useI18n } from "vue-i18n";
import { RouterLink } from "vue-router";

import BaseButton from "@/components/base/BaseButton.vue";
import BaseEmptyState from "@/components/base/BaseEmptyState.vue";
import BasePagination from "@/components/base/BasePagination.vue";
import IconCircle from "@/components/icon/IconCircle.vue";
import OrderListCard from "@/components/order/OrderListCard.vue";
import { usePagedList } from "@/composables/common/usePagedList";
import { usePageQuery } from "@/composables/common/usePageQuery";
import { usePolling } from "@/composables/common/usePolling";
import { useMyOrdersStore } from "@/stores/my-orders";
import { ORDER_POLL_INTERVAL_MS } from "@/utils/constants/order.constants";
import { ROUTES } from "@/utils/constants/routes.constants";

const { t } = useI18n();

const page = usePageQuery();

const myOrders = useMyOrdersStore();
const { hasActiveOrders } = storeToRefs(myOrders);

const {
  rows: orders,
  totalPages,
  isPending,
  hasLoadError,
  isEmpty,
  reload: loadOrders,
} = usePagedList({
  query: () => ({ page: page.value }),
  fetch: myOrders.fetchList,
  page: () => myOrders.page,
  isLoading: () => myOrders.isListLoading,
  error: () => myOrders.listError,
});
usePolling(loadOrders, () => (hasActiveOrders.value ? ORDER_POLL_INTERVAL_MS : false));
</script>

<template>
  <section class="mx-auto flex w-full max-w-3xl flex-col gap-6">
    <h1 class="text-page-title">{{ t("orders.title") }}</h1>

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
      :title="t('orders.loadError.title')"
      :description="t('orders.loadError.description')"
    >
      <template #actions>
        <BaseButton variant="secondary" :label="t('common.retry')" @click="loadOrders" />
      </template>
    </BaseEmptyState>

    <div
      v-else-if="isEmpty"
      class="flex flex-col items-center gap-3 px-4 py-16 text-center"
      data-test="orders-empty"
    >
      <IconCircle icon="pi pi-clipboard" />
      <h2 class="text-label font-bold">{{ t("orders.empty.title") }}</h2>
      <p class="max-w-sm text-muted-foreground">
        {{ t("orders.empty.description") }}
      </p>
      <RouterLink
        :to="{ name: ROUTES.HOME.NAME }"
        class="mt-2 inline-flex h-10 items-center gap-2 rounded-control bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover"
      >
        {{ t("orders.empty.browseMenu") }}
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
