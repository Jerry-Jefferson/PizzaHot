<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";

import BaseCard from "@/components/base/BaseCard.vue";
import { DeliveryType, type Order } from "@/types/order.types";
import { PAYMENT_METHOD_META } from "@/utils/constants/order.constants";

interface OrderDeliveryDetailsCardProps {
  order: Pick<Order, "delivery" | "paymentMethod" | "address" | "comment">;
}

const { order } = defineProps<OrderDeliveryDetailsCardProps>();

const { t } = useI18n();

const isDelivery = computed(() => order.delivery === DeliveryType.DELIVERY);
const methodEmoji = computed(() => (isDelivery.value ? "🛵" : "🏪"));
const payment = computed(() => PAYMENT_METHOD_META[order.paymentMethod]);
</script>

<template>
  <BaseCard>
    <h2 class="text-section-title">{{ t("orders.deliveryDetails.title") }}</h2>
    <dl class="grid grid-cols-2 gap-x-6 gap-y-4">
      <div class="flex flex-col gap-1">
        <dt class="text-caption">{{ t("orders.deliveryDetails.method") }}</dt>
        <dd class="text-label" data-test="delivery-method">
          <span aria-hidden="true">{{ methodEmoji }}</span>
          {{
            isDelivery ? t("orders.deliveryDetails.delivery") : t("orders.deliveryDetails.pickup")
          }}
        </dd>
      </div>
      <div class="flex flex-col gap-1">
        <dt class="text-caption">{{ t("orders.deliveryDetails.payment") }}</dt>
        <dd class="flex items-center gap-2 text-label" data-test="payment-method">
          <i :class="payment.icon" aria-hidden="true" />
          {{ t(payment.labelKey) }}
        </dd>
      </div>
      <div v-if="isDelivery" class="col-span-2 flex flex-col gap-1">
        <dt class="text-caption">{{ t("orders.deliveryDetails.address") }}</dt>
        <dd class="text-label break-words" data-test="delivery-address">{{ order.address }}</dd>
      </div>
      <div v-if="order.comment" class="col-span-2 flex flex-col gap-1">
        <dt class="text-caption">{{ t("orders.deliveryDetails.instructions") }}</dt>
        <dd class="text-label break-words whitespace-pre-line" data-test="delivery-comment">
          {{ order.comment }}
        </dd>
      </div>
    </dl>
  </BaseCard>
</template>
