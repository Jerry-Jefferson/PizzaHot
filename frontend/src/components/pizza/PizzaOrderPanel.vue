<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";

import BaseButton from "@/components/base/BaseButton.vue";
import BaseQuantityStepper from "@/components/base/BaseQuantityStepper.vue";
import { useFormat } from "@/composables/common/useFormat";
import type { PendingAction } from "@/types/pizza.types";
import { MAX_PIZZA_QUANTITY } from "@/utils/constants/limits.constants";

interface PizzaOrderPanelProps {
  price: number;
  inCart?: number;
  pendingAction?: PendingAction | null;
}

interface PizzaOrderPanelEmits {
  addToCart: [];
  orderNow: [];
}

const { price, inCart = 0, pendingAction = null } = defineProps<PizzaOrderPanelProps>();
const emit = defineEmits<PizzaOrderPanelEmits>();

const quantity = defineModel<number>("quantity", { required: true });

const { t } = useI18n();
const { formatPrice } = useFormat();

const total = computed(() => price * quantity.value);
const remaining = computed(() => Math.max(MAX_PIZZA_QUANTITY - inCart, 0));
const exceedsLimit = computed(() => inCart + quantity.value > MAX_PIZZA_QUANTITY);
const limitWarning = computed(() =>
  remaining.value === 0
    ? t("pizza.limitReached", { max: MAX_PIZZA_QUANTITY })
    : t("pizza.limitRemaining", { remaining: remaining.value, max: MAX_PIZZA_QUANTITY })
);
const isBusy = computed(() => pendingAction !== null);
</script>

<template>
  <div class="flex flex-col gap-5">
    <div class="flex items-end justify-between gap-4">
      <div class="flex flex-col gap-2">
        <span class="text-caption">{{ t("common.quantity.label") }}</span>
        <BaseQuantityStepper v-model="quantity" :disabled="isBusy" />
      </div>
      <div class="flex flex-col items-end gap-1">
        <span class="text-caption">{{ t("common.total") }}</span>
        <span class="font-display text-3xl font-bold" data-test="pizza-total">
          {{ formatPrice(total) }}
        </span>
      </div>
    </div>

    <p v-if="inCart > 0" class="text-caption" data-test="in-cart-caption">
      {{ t("pizza.alreadyInCart", { count: inCart }) }}
    </p>
    <p
      v-if="exceedsLimit"
      class="flex items-center gap-1.5 text-xs text-primary"
      role="alert"
      data-test="limit-warning"
    >
      <i class="pi pi-exclamation-circle" aria-hidden="true" />
      {{ limitWarning }}
    </p>

    <div class="flex flex-col gap-3 sm:flex-row">
      <BaseButton
        class="flex-1"
        size="lg"
        icon="pi pi-shopping-cart"
        :label="t('pizza.addToCart')"
        :loading="pendingAction === 'add'"
        :disabled="exceedsLimit || isBusy"
        @click="emit('addToCart')"
      />
      <BaseButton
        size="lg"
        variant="outline"
        :label="t('pizza.orderNow')"
        :loading="pendingAction === 'order'"
        :disabled="exceedsLimit || isBusy"
        @click="emit('orderNow')"
      />
    </div>

    <dl class="flex justify-between border-t border-border pt-4 text-sm">
      <dt class="text-muted-foreground">{{ t("pizza.price") }}</dt>
      <dd class="font-semibold" data-test="pizza-price">{{ formatPrice(price) }}</dd>
    </dl>
  </div>
</template>
