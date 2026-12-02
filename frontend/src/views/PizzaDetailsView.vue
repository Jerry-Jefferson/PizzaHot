<script setup lang="ts">
import { storeToRefs } from "pinia";
import { computed, ref, watch } from "vue";
import { type RouteLocationRaw, useRoute, useRouter } from "vue-router";

import BaseBackLink from "@/components/base/BaseBackLink.vue";
import BaseButton from "@/components/base/BaseButton.vue";
import BaseEmptyState from "@/components/base/BaseEmptyState.vue";
import IngredientChips from "@/components/pizza/IngredientChips.vue";
import PizzaDetailsImage from "@/components/pizza/PizzaDetailsImage.vue";
import PizzaDetailsInfo from "@/components/pizza/PizzaDetailsInfo.vue";
import PizzaDetailsSkeleton from "@/components/pizza/PizzaDetailsSkeleton.vue";
import PizzaOrderPanel from "@/components/pizza/PizzaOrderPanel.vue";
import { useAppToast } from "@/composables/common/useAppToast";
import { useAuthStore } from "@/stores/auth";
import { useCartStore } from "@/stores/cart";
import { usePizzasStore } from "@/stores/pizzas";
import type { PendingAction } from "@/types/pizza.types";
import { ROUTES } from "@/utils/constants/routes.constants";
import { formatDocumentTitle } from "@/utils/document-title";
import { getErrorStatus } from "@/utils/errors";
import { logError } from "@/utils/logger";

const NOT_FOUND_STATUSES = new Set([400, 404]);

const route = useRoute();
const router = useRouter();
const { isAuthenticated } = storeToRefs(useAuthStore());
const { showSuccess, showError } = useAppToast();

const pizzaId = computed(() => String(route.params.id));
const pizzasStore = usePizzasStore();
const { selected: pizza, isSelectedLoading, selectedError: error } = storeToRefs(pizzasStore);
watch(pizzaId, pizzasStore.fetchPizza, { immediate: true });
const isPending = computed(() => isSelectedLoading.value && pizza.value === null);
const cartStore = useCartStore();
const { cart } = storeToRefs(cartStore);
cartStore.ensureLoaded().catch(logError("Pizza details cart load"));

const quantity = ref(1);
const pendingAction = ref<PendingAction | null>(null);

const isNotFound = computed(() => NOT_FOUND_STATUSES.has(getErrorStatus(error.value) ?? 0));
const inCart = computed(
  () => cart.value?.cartItems.find((item) => item.pizza?.id === pizzaId.value)?.quantity ?? 0
);

const menuLink = computed<RouteLocationRaw>(() => {
  const back: unknown = router.options.history.state.back;
  if (typeof back === "string" && router.resolve(back).name === ROUTES.HOME.NAME) {
    return back;
  }
  return { name: ROUTES.HOME.NAME };
});

watch(
  () => pizza.value?.name,
  (name) => {
    document.title = formatDocumentTitle(name ?? route.meta.title);
  },
  { immediate: true }
);

watch(pizzaId, () => {
  quantity.value = 1;
});

async function submit(action: PendingAction): Promise<void> {
  const currentPizza = pizza.value;
  if (!currentPizza || pendingAction.value) {
    return;
  }
  if (!isAuthenticated.value) {
    await router.push({ name: ROUTES.SIGN_IN.NAME, query: { redirect: route.fullPath } });
    return;
  }
  pendingAction.value = action;
  const addedQuantity = quantity.value;
  try {
    await cartStore.addItem({ pizzaId: currentPizza.id, quantity: addedQuantity });
    quantity.value = 1;
    if (action === "order") {
      await router.push({ name: ROUTES.CHECKOUT.NAME });
    } else {
      showSuccess(`${currentPizza.name} ×${String(addedQuantity)} added to cart`);
    }
  } catch (submitError) {
    showError(submitError, "Couldn't add to cart");
  } finally {
    pendingAction.value = null;
  }
}
</script>

<template>
  <section class="flex flex-col gap-6">
    <BaseBackLink :to="menuLink" label="Back to menu" />

    <PizzaDetailsSkeleton v-if="isPending" />

    <BaseEmptyState
      v-else-if="isNotFound"
      icon="pi pi-search"
      title="This pizza is no longer on the menu"
      description="It may have been removed. Take a look at what else we have."
    >
      <template #actions>
        <BaseButton
          variant="secondary"
          icon="pi pi-arrow-left"
          label="Back to menu"
          @click="router.push(menuLink)"
        />
      </template>
    </BaseEmptyState>

    <BaseEmptyState
      v-else-if="!pizza"
      icon="pi pi-exclamation-circle"
      title="Couldn't load this pizza"
      description="Please check your connection and try again."
    />

    <div v-else class="grid gap-10 lg:grid-cols-2">
      <PizzaDetailsImage :image="pizza.image" :alt="pizza.name" />
      <div class="flex flex-col gap-6">
        <PizzaDetailsInfo :name="pizza.name" :description="pizza.description" />
        <IngredientChips :ingredients="pizza.ingredients ?? []" />
        <PizzaOrderPanel
          v-model:quantity="quantity"
          :price="pizza.price"
          :in-cart="inCart"
          :pending-action="pendingAction"
          @add-to-cart="submit('add')"
          @order-now="submit('order')"
        />
      </div>
    </div>
  </section>
</template>
