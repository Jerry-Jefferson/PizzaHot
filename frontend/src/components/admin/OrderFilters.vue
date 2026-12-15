<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";

import BaseSelect from "@/components/base/BaseSelect.vue";
import type { DeliveryType, OrderStatus, PaymentMethod } from "@/types/order.types";
import {
  DELIVERY_TYPE_LABEL_KEYS,
  DELIVERY_TYPES,
  ORDER_STATUS_META,
  ORDER_STATUSES,
  PAYMENT_METHOD_META,
  PAYMENT_METHODS,
} from "@/utils/constants/order.constants";

const status = defineModel<OrderStatus | "">("status", { required: true });
const delivery = defineModel<DeliveryType | "">("delivery", { required: true });
const paymentMethod = defineModel<PaymentMethod | "">("paymentMethod", { required: true });

const { t } = useI18n();

const statusOptions = computed(() => [
  { label: t("admin.orders.filters.allStatuses"), value: "" as const },
  ...ORDER_STATUSES.map((value) => ({ label: t(ORDER_STATUS_META[value].labelKey), value })),
]);

const deliveryOptions = computed(() => [
  { label: t("admin.orders.filters.allDeliveryTypes"), value: "" as const },
  ...DELIVERY_TYPES.map((value) => ({ label: t(DELIVERY_TYPE_LABEL_KEYS[value]), value })),
]);

const paymentOptions = computed(() => [
  { label: t("admin.orders.filters.allPaymentMethods"), value: "" as const },
  ...PAYMENT_METHODS.map((value) => ({ label: t(PAYMENT_METHOD_META[value].labelKey), value })),
]);
</script>

<template>
  <div class="grid gap-3 sm:grid-cols-3">
    <BaseSelect
      :model-value="status"
      :options="statusOptions"
      :aria-label="t('admin.orders.filters.byStatus')"
      data-test="filter-status"
      @update:model-value="status = $event ?? ''"
    />
    <BaseSelect
      :model-value="delivery"
      :options="deliveryOptions"
      :aria-label="t('admin.orders.filters.byDelivery')"
      data-test="filter-delivery"
      @update:model-value="delivery = $event ?? ''"
    />
    <BaseSelect
      :model-value="paymentMethod"
      :options="paymentOptions"
      :aria-label="t('admin.orders.filters.byPayment')"
      data-test="filter-payment"
      @update:model-value="paymentMethod = $event ?? ''"
    />
  </div>
</template>
