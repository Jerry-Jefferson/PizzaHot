<script setup lang="ts">
import { storeToRefs } from "pinia";
import Skeleton from "primevue/skeleton";
import { computed, watch } from "vue";
import { useI18n } from "vue-i18n";
import { useRoute, useRouter } from "vue-router";

import BaseBackLink from "@/components/base/BaseBackLink.vue";
import BaseButton from "@/components/base/BaseButton.vue";
import BaseCard from "@/components/base/BaseCard.vue";
import BaseEmptyState from "@/components/base/BaseEmptyState.vue";
import OrderDeliveryDetailsCard from "@/components/order/OrderDeliveryDetailsCard.vue";
import OrderItemsCard from "@/components/order/OrderItemsCard.vue";
import OrderPlacedBanner from "@/components/order/OrderPlacedBanner.vue";
import OrderProgressStepper from "@/components/order/OrderProgressStepper.vue";
import OrderStatusBadge from "@/components/order/OrderStatusBadge.vue";
import { useFormat } from "@/composables/common/useFormat";
import { useLoadState } from "@/composables/common/useLoadState";
import { usePolling } from "@/composables/common/usePolling";
import { useMyOrdersStore } from "@/stores/my-orders";
import { OrderStatus } from "@/types/order.types";
import { ORDER_POLL_INTERVAL_MS } from "@/utils/constants/order.constants";
import { ROUTES } from "@/utils/constants/routes.constants";
import { isNotFoundError } from "@/utils/errors";
import { shortId } from "@/utils/format";

const { t } = useI18n();
const { formatLongDate } = useFormat();

const route = useRoute();
const router = useRouter();

const orderId = computed(() => String(route.params.id));
const myOrders = useMyOrdersStore();
const {
  selected: order,
  isSelectedLoading,
  selectedError: error,
  isSelectedActive,
} = storeToRefs(myOrders);

function loadOrder(): Promise<void> {
  return myOrders.fetchOrder(orderId.value);
}

watch(orderId, loadOrder, { immediate: true });
usePolling(loadOrder, () => (isSelectedActive.value ? ORDER_POLL_INTERVAL_MS : false));
const { isPending } = useLoadState({ data: order, isLoading: isSelectedLoading, error });

const isJustPlaced = computed(() => route.query.placed === "1");
const isNotFound = computed(() => isNotFoundError(error.value));
const isCancelled = computed(() => order.value?.status === OrderStatus.CANCELLED);
const isAwaitingConfirmation = computed(() => order.value?.status === OrderStatus.PENDING);
</script>

<template>
  <section class="mx-auto flex w-full max-w-2xl flex-col gap-6">
    <BaseBackLink :to="{ name: ROUTES.MY_ORDERS.NAME }" :label="t('orders.backToOrders')" />

    <div v-if="isPending" class="flex flex-col gap-6" aria-hidden="true" data-test="order-skeleton">
      <Skeleton width="50%" height="2.5rem" />
      <Skeleton height="7rem" border-radius="1rem" />
      <Skeleton height="14rem" border-radius="1rem" />
    </div>

    <BaseEmptyState
      v-else-if="isNotFound"
      icon="pi pi-search"
      :title="t('orders.notFound.title')"
      :description="t('orders.notFound.description')"
    >
      <template #actions>
        <BaseButton
          variant="secondary"
          icon="pi pi-arrow-left"
          :label="t('orders.backToOrders')"
          @click="router.push({ name: ROUTES.MY_ORDERS.NAME })"
        />
      </template>
    </BaseEmptyState>

    <BaseEmptyState
      v-else-if="!order"
      icon="pi pi-exclamation-circle"
      :title="t('orders.detailsLoadError.title')"
      :description="t('orders.detailsLoadError.description')"
    >
      <template #actions>
        <BaseButton variant="secondary" :label="t('common.retry')" @click="loadOrder" />
      </template>
    </BaseEmptyState>

    <template v-else>
      <header class="flex flex-col gap-1">
        <div class="flex items-center justify-between gap-3">
          <h1 class="text-page-title">
            {{ t("orders.orderNumber", { id: shortId(order.id) }) }}
          </h1>
          <OrderStatusBadge :status="order.status" />
        </div>
        <time :datetime="order.createdAt" class="text-muted-foreground">
          {{ formatLongDate(order.createdAt) }}
        </time>
      </header>

      <OrderPlacedBanner v-if="isJustPlaced" />

      <BaseCard>
        <h2 class="text-section-title">{{ t("orders.progress.title") }}</h2>
        <p
          v-if="isCancelled"
          class="flex items-center gap-2 rounded-control bg-primary/5 px-3 py-2.5 text-sm text-primary"
          role="status"
          data-test="order-cancelled"
        >
          <i class="pi pi-times-circle" aria-hidden="true" />
          {{ t("orders.progress.cancelled") }}
        </p>
        <template v-else>
          <p v-if="isAwaitingConfirmation" class="text-caption" data-test="order-pending">
            {{ t("orders.progress.pending") }}
          </p>
          <OrderProgressStepper :status="order.status" :delivery="order.delivery" />
        </template>
      </BaseCard>

      <OrderItemsCard :order="order" />
      <OrderDeliveryDetailsCard :order="order" />
    </template>
  </section>
</template>
