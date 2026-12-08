<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";

import BaseStatusBadge from "@/components/base/BaseStatusBadge.vue";
import type { OrderStatus } from "@/types/order.types";
import { ORDER_STATUS_META } from "@/utils/constants/order.constants";

interface OrderStatusBadgeProps {
  status: OrderStatus;
}

const { status } = defineProps<OrderStatusBadgeProps>();

const { t } = useI18n();

const meta = computed(() => ORDER_STATUS_META[status]);
</script>

<template>
  <BaseStatusBadge :tone="meta.tone" dot data-test="order-status">{{
    t(meta.labelKey)
  }}</BaseStatusBadge>
</template>
