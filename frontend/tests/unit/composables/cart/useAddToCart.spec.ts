import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defineComponent } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";

import { useAddToCart } from "@/composables/cart/useAddToCart";
import { routes } from "@/router/routes";
import * as cartApi from "@/services/api/cart";
import { useAuthStore } from "@/stores/auth";
import { useCartStore } from "@/stores/cart";
import { resetAllStores } from "@/stores/helpers/reset-stores";
import type { Cart, CartItem } from "@/types/cart.types";
import type { Pizza } from "@/types/pizza.types";
import type { User } from "@/types/user.types";

vi.mock("@/services/api/cart", () => ({
  getCart: vi.fn(),
  addItem: vi.fn(),
  updateItemQuantity: vi.fn(),
  removeItem: vi.fn(),
  clearCart: vi.fn(),
  applyPromocode: vi.fn(),
  removePromocode: vi.fn(),
}));

const { toastAdd } = vi.hoisted(() => ({ toastAdd: vi.fn() }));
vi.mock("primevue/usetoast", () => ({ useToast: () => ({ add: toastAdd }) }));

const PIZZA = { id: "p1", name: "Margherita" } as Pizza;

const item = (pizzaId: string | null, quantity: number): CartItem =>
  ({
    id: `item-${pizzaId ?? "gone"}`,
    quantity,
    pizza: pizzaId ? ({ id: pizzaId } as Pizza) : null,
  });

const cartWith = (...cartItems: CartItem[]): Cart => ({ id: "c1", cartItems }) as Cart;

const deferred = <T>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((settle) => {
    resolve = settle;
  });
  return { promise, resolve };
};

async function setup({ signedIn = true } = {}) {
  const pinia = createPinia();
  setActivePinia(pinia);
  if (signedIn) {
    useAuthStore().user = { id: "u1", role: "user", email: "a@b.c" } as User;
    await useCartStore().refresh();
    vi.mocked(cartApi.getCart).mockClear();
  }
  const router = createRouter({ history: createMemoryHistory(), routes });
  await router.push("/pizzas/p1?from=menu");
  let result!: ReturnType<typeof useAddToCart>;
  mount(
    defineComponent({
      setup: () => {
        result = useAddToCart();
        return () => null;
      },
    }),
    { global: { plugins: [pinia, router] } }
  );
  await flushPromises();
  return { router, ...result };
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(cartApi.getCart).mockResolvedValue(cartWith());
});

afterEach(() => {
  resetAllStores();
});

describe("useAddToCart", () => {
  describe("cartQuantities", () => {
    it("maps each pizza in the cart to its quantity and skips removed pizzas", async () => {
      vi.mocked(cartApi.getCart).mockResolvedValue(cartWith(item("p1", 2), item(null, 1)));

      const { cartQuantities } = await setup();

      expect(cartQuantities.value).toEqual({ p1: 2 });
    });

    it("does not fetch the cart itself and reads what the layout loaded", async () => {
      vi.mocked(cartApi.getCart).mockResolvedValue(cartWith(item("p1", 3)));

      const { cartQuantities } = await setup();

      expect(cartApi.getCart).not.toHaveBeenCalled();
      expect(cartQuantities.value).toEqual({ p1: 3 });
    });

    it("is empty for a guest", async () => {
      const { cartQuantities } = await setup({ signedIn: false });

      expect(cartQuantities.value).toEqual({});
    });
  });

  describe("addToCart", () => {
    it("adds one pizza by default and reports success", async () => {
      vi.mocked(cartApi.addItem).mockResolvedValue(item("p1", 1));
      const { addToCart } = await setup();

      await expect(addToCart(PIZZA)).resolves.toBe(true);

      expect(cartApi.addItem).toHaveBeenCalledWith({ pizzaId: "p1", quantity: 1 });
    });

    it("adds the requested quantity", async () => {
      vi.mocked(cartApi.addItem).mockResolvedValue(item("p1", 3));
      const { addToCart } = await setup();

      await addToCart(PIZZA, 3);

      expect(cartApi.addItem).toHaveBeenCalledWith({ pizzaId: "p1", quantity: 3 });
    });

    it("sends a guest to sign-in with a redirect back", async () => {
      const { addToCart, router } = await setup({ signedIn: false });

      await expect(addToCart(PIZZA)).resolves.toBe(false);

      expect(cartApi.addItem).not.toHaveBeenCalled();
      expect(router.currentRoute.value.name).toBe("sign-in");
      expect(router.currentRoute.value.query.redirect).toBe("/pizzas/p1?from=menu");
    });

    it("toasts the error and reports failure when adding fails", async () => {
      vi.mocked(cartApi.addItem).mockRejectedValue(new Error("Out of stock"));
      const { addToCart, addingPizzaIds } = await setup();

      await expect(addToCart(PIZZA)).resolves.toBe(false);

      expect(toastAdd).toHaveBeenCalledWith(
        expect.objectContaining({ severity: "error", summary: "Couldn't add to cart" })
      );
      expect(addingPizzaIds.has("p1")).toBe(false);
    });

    it("tracks the pizza as adding and ignores a repeat click until it settles", async () => {
      const adding = deferred<CartItem>();
      vi.mocked(cartApi.addItem).mockReturnValue(adding.promise);
      const { addToCart, addingPizzaIds } = await setup();
      const first = addToCart(PIZZA);

      await expect(addToCart(PIZZA)).resolves.toBe(false);

      expect(addingPizzaIds.has("p1")).toBe(true);
      expect(cartApi.addItem).toHaveBeenCalledTimes(1);
      adding.resolve(item("p1", 1));
      await expect(first).resolves.toBe(true);
      expect(addingPizzaIds.has("p1")).toBe(false);
    });
  });
});
