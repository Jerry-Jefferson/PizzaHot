import { storeToRefs } from "pinia";
import { computed, type ComputedRef } from "vue";
import { useI18n } from "vue-i18n";
import { useRoute, useRouter } from "vue-router";

import { useAction } from "@/composables/common/useAction";
import { useAppToast } from "@/composables/common/useAppToast";
import { useAuthStore } from "@/stores/auth";
import { useCartStore } from "@/stores/cart";
import type { Pizza } from "@/types/pizza.types";
import { ROUTES } from "@/utils/constants/routes.constants";

interface AddToCart {
  cartQuantities: ComputedRef<Record<string, number>>;
  addingPizzaIds: ReadonlySet<string>;
  addToCart: (pizza: Pick<Pizza, "id">, quantity?: number) => Promise<boolean>;
}

export function useAddToCart(): AddToCart {
  const { t } = useI18n();
  const route = useRoute();
  const router = useRouter();
  const { isAuthenticated } = storeToRefs(useAuthStore());
  const { showError } = useAppToast();

  const cartStore = useCartStore();
  const { cart } = storeToRefs(cartStore);

  const {
    run: addItem,
    isRunning: isAdding,
    runningKeys: addingPizzaIds,
  } = useAction(cartStore.addItem, { keyOf: (payload) => payload.pizzaId });

  const cartQuantities = computed(() =>
    Object.fromEntries(
      (cart.value?.cartItems ?? []).flatMap((item) =>
        item.pizza ? [[item.pizza.id, item.quantity] as const] : []
      )
    )
  );

  async function addToCart(pizza: Pick<Pizza, "id">, quantity = 1): Promise<boolean> {
    if (!isAuthenticated.value) {
      await router.push({ name: ROUTES.SIGN_IN.NAME, query: { redirect: route.fullPath } });
      return false;
    }
    if (isAdding(pizza.id)) {
      return false;
    }
    try {
      await addItem({ pizzaId: pizza.id, quantity });
      return true;
    } catch (error) {
      showError(error, t("cart.addError"));
      return false;
    }
  }

  return { cartQuantities, addingPizzaIds, addToCart };
}
