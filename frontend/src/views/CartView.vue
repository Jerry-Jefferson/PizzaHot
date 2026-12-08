<script setup lang="ts">
import { storeToRefs } from "pinia";
import Skeleton from "primevue/skeleton";
import { computed, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { RouterLink } from "vue-router";

import BaseButton from "@/components/base/BaseButton.vue";
import BaseCard from "@/components/base/BaseCard.vue";
import BaseEmptyState from "@/components/base/BaseEmptyState.vue";
import CartItemRow from "@/components/cart/CartItemRow.vue";
import EmptyCartState from "@/components/cart/EmptyCartState.vue";
import OrderSummaryCard from "@/components/cart/OrderSummaryCard.vue";
import PromoCodeField from "@/components/cart/PromoCodeField.vue";
import { useAction } from "@/composables/common/useAction";
import { useAppToast } from "@/composables/common/useAppToast";
import { useConfirmDanger } from "@/composables/common/useConfirmDanger";
import { useLoadState } from "@/composables/common/useLoadState";
import { useCartStore } from "@/stores/cart";
import type { CartItem } from "@/types/cart.types";
import { FALLBACK_ERROR_MESSAGE } from "@/utils/constants/errors.constants";
import { ROUTES } from "@/utils/constants/routes.constants";
import { getErrorMessage } from "@/utils/errors";
import { logError } from "@/utils/logger";

const { t } = useI18n();

const { showError } = useAppToast();
const confirmDanger = useConfirmDanger();

const cartStore = useCartStore();
const { cart, error, itemCount } = storeToRefs(cartStore);
cartStore.refreshIfIdle().catch(logError("Cart load"));
const { run: clearCart, isRunning: isClearing } = useAction(cartStore.clear);
const { run: applyPromocode, isRunning: isApplyingPromocode } = useAction(cartStore.applyPromocode);
const { run: removePromocode, isRunning: isRemovingPromocode } = useAction(
  cartStore.removePromocode
);

const promoInput = ref("");
const promoError = ref<string | null>(null);

const items = computed(() => cart.value?.cartItems ?? []);
const { hasLoadError } = useLoadState({ data: cart, isLoading: false, error });
const isEmpty = computed(() => cart.value !== null && items.value.length === 0);
const itemCountCaption = computed(() => t("cart.itemCount", itemCount.value));
const isPromoBusy = computed(() => isApplyingPromocode() || isRemovingPromocode());

watch(promoInput, () => {
  promoError.value = null;
});

function promoErrorMessage(error: unknown): string {
  const message = getErrorMessage(error);
  return message === FALLBACK_ERROR_MESSAGE ? t("cart.promo.invalid") : message;
}

function updateQuantity(item: CartItem, quantity: number): void {
  if (!item.pizza) {
    return;
  }
  cartStore.updateQuantity({ pizzaId: item.pizza.id, quantity }).catch((updateError: unknown) => {
    showError(updateError, t("cart.updateQuantityError"));
  });
}

async function remove(item: CartItem): Promise<void> {
  if (!item.pizza) {
    await cartStore.refresh();
    return;
  }
  try {
    await cartStore.removeItem(item.pizza.id);
  } catch (error) {
    showError(error, t("cart.removeItemError"));
  }
}

async function applyCode(): Promise<void> {
  const code = promoInput.value.trim().toUpperCase();
  if (!code || isPromoBusy.value) {
    return;
  }
  try {
    await applyPromocode(code);
    promoInput.value = "";
  } catch (error) {
    promoError.value = promoErrorMessage(error);
  }
}

async function changeCode(): Promise<void> {
  if (isPromoBusy.value) {
    return;
  }
  try {
    await removePromocode();
  } catch (error) {
    showError(error, t("cart.promo.removeError"));
  }
}

function confirmClearCart(): void {
  confirmDanger({
    title: t("cart.clearConfirm.title"),
    message: t("cart.clearConfirm.message"),
    confirmLabel: t("cart.clear"),
    errorSummary: t("cart.clearConfirm.error"),
    onConfirm: () => clearCart(),
  });
}
</script>

<template>
  <section class="flex flex-col gap-6">
    <template v-if="isEmpty">
      <h1 class="text-page-title">{{ t("cart.title") }}</h1>
      <EmptyCartState />
    </template>

    <template v-else>
      <header class="flex flex-wrap items-center gap-3">
        <RouterLink
          :to="{ name: ROUTES.HOME.NAME }"
          :aria-label="t('menu.backToMenu')"
          class="flex size-10 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <i class="pi pi-arrow-left" aria-hidden="true" />
        </RouterLink>
        <h1 class="text-page-title">{{ t("cart.title") }}</h1>
        <span v-if="cart" class="text-muted-foreground" data-test="cart-item-count">
          {{ itemCountCaption }}
        </span>
        <BaseButton
          v-if="cart"
          class="ml-auto"
          variant="ghost"
          size="sm"
          icon="pi pi-trash"
          :label="t('cart.clear')"
          :disabled="isClearing()"
          @click="confirmClearCart"
        />
      </header>

      <BaseEmptyState
        v-if="hasLoadError"
        icon="pi pi-exclamation-circle"
        :title="t('cart.loadError.title')"
        :description="t('cart.loadError.description')"
      >
        <template #actions>
          <BaseButton variant="secondary" :label="t('common.retry')" @click="cartStore.refresh" />
        </template>
      </BaseEmptyState>

      <div v-else class="grid items-start gap-6 lg:grid-cols-[1fr_320px]">
        <BaseCard>
          <div
            v-if="!cart"
            class="flex flex-col gap-5"
            aria-hidden="true"
            data-test="cart-skeleton"
          >
            <div v-for="index in 2" :key="index" class="flex gap-4">
              <Skeleton width="6rem" height="6rem" border-radius="0.75rem" />
              <div class="flex flex-1 flex-col gap-2">
                <Skeleton width="50%" height="1.5rem" />
                <Skeleton width="25%" height="1rem" />
                <Skeleton width="8rem" height="2.5rem" />
              </div>
            </div>
          </div>
          <ul v-else class="flex flex-col divide-y divide-border">
            <CartItemRow
              v-for="item in items"
              :key="item.id"
              :item="item"
              :disabled="isClearing()"
              @update-quantity="updateQuantity(item, $event)"
              @remove="remove(item)"
            />
          </ul>
        </BaseCard>

        <OrderSummaryCard
          v-if="cart"
          :total-price="cart.totalPrice"
          :discount-amount="cart.discountAmount"
          :final-price="cart.finalPrice"
          :promo-code="cart.promocode?.code"
        >
          <PromoCodeField
            v-model="promoInput"
            :applied-code="cart.promocode?.code"
            :error="promoError"
            :loading="isPromoBusy"
            @apply="applyCode"
            @change="changeCode"
          />
          <template #actions>
            <RouterLink
              :to="{ name: ROUTES.CHECKOUT.NAME }"
              class="inline-flex h-12 w-full items-center justify-center rounded-control bg-primary px-6 text-base font-medium text-primary-foreground transition-colors hover:bg-primary-hover"
            >
              {{ t("cart.proceedToCheckout") }}
            </RouterLink>
            <RouterLink
              :to="{ name: ROUTES.HOME.NAME }"
              class="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              {{ t("cart.continueShopping") }}
            </RouterLink>
          </template>
        </OrderSummaryCard>
      </div>
    </template>
  </section>
</template>
