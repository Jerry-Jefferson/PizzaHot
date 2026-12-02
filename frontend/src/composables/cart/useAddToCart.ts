import { storeToRefs } from "pinia";
import { computed, type ComputedRef, reactive } from "vue";
import { useRoute, useRouter } from "vue-router";

import { useAppToast } from "@/composables/common/useAppToast";
import { useAuthStore } from "@/stores/auth";
import { useCartStore } from "@/stores/cart";
import type { Pizza } from "@/types/pizza.types";
import { ROUTES } from "@/utils/constants/routes.constants";
import { logError } from "@/utils/logger";

interface AddToCart {
  cartQuantities: ComputedRef<Record<string, number>>;
  addingPizzaIds: ReadonlySet<string>;
  addToCart: (pizza: Pick<Pizza, "id">, quantity?: number) => Promise<boolean>;
}

export function useAddToCart(): AddToCart {
  const route = useRoute();
  const router = useRouter();
  const { isAuthenticated } = storeToRefs(useAuthStore());
  const { showError } = useAppToast();

  const cartStore = useCartStore();
  const { cart } = storeToRefs(cartStore);
  cartStore.ensureLoaded().catch(logError("Cart load"));

  const addingPizzaIds = reactive(new Set<string>());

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
    if (addingPizzaIds.has(pizza.id)) {
      return false;
    }
    addingPizzaIds.add(pizza.id);
    try {
      await cartStore.addItem({ pizzaId: pizza.id, quantity });
      return true;
    } catch (error) {
      showError(error, "Couldn't add to cart");
      return false;
    } finally {
      addingPizzaIds.delete(pizza.id);
    }
  }

  return { cartQuantities, addingPizzaIds, addToCart };
}
