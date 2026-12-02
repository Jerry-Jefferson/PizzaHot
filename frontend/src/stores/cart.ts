import { acceptHMRUpdate, defineStore } from "pinia";
import { computed, ref } from "vue";

import * as cartApi from "@/services/api/cart";
import { createOrder } from "@/services/api/orders";
import type { Cart, CartItem, CartItemPayload } from "@/types/cart.types";
import type { CreateOrderPayload, Order } from "@/types/order.types";
import { CART_CLEAR_REFETCH_DELAY_MS } from "@/utils/constants/order.constants";
import { logError } from "@/utils/logger";

import { useAuthStore } from "./auth";
import { registerStoreReset } from "./reset-stores";

function upsertCartItem(cart: Cart | null, item: CartItem): Cart | null {
  if (!cart) {
    return cart;
  }
  const exists = cart.cartItems.some((cartItem) => cartItem.id === item.id);
  const cartItems = exists
    ? cart.cartItems.map((cartItem) => (cartItem.id === item.id ? item : cartItem))
    : [...cart.cartItems, item];
  return { ...cart, cartItems };
}

function setItemQuantity(cart: Cart | null, pizzaId: string, quantity: number): Cart | null {
  if (!cart) {
    return cart;
  }
  const cartItems = cart.cartItems
    .map((item) => (item.pizza?.id === pizzaId ? { ...item, quantity } : item))
    .filter((item) => item.quantity > 0);
  return { ...cart, cartItems };
}

function emptied(cart: Cart | null): Cart | null {
  return (
    cart && {
      ...cart,
      cartItems: [],
      promocode: null,
      totalPrice: 0,
      discountAmount: 0,
      finalPrice: 0,
    }
  );
}

export const useCartStore = defineStore("cart", () => {
  const auth = useAuthStore();

  const cart = ref<Cart | null>(null);
  const isLoading = ref(false);
  const error = ref<unknown>(null);
  // Optimistic quantity updates in flight. While above 0, fetched carts are dropped so they
  // cannot overwrite optimistic quantities; the update that brings it back to 0 refreshes once.
  const pendingQuantityUpdates = ref(0);

  const itemCount = computed(
    () => cart.value?.cartItems.reduce((count, item) => count + item.quantity, 0) ?? 0
  );

  let session = {};
  let latestFetch: object | null = null;
  let inFlightFetch: Promise<void> | null = null;
  let refreshAfterOrderTimer: ReturnType<typeof setTimeout> | undefined;

  async function load(request: object): Promise<void> {
    // Mutations and remounts overlap; only the latest fetch may write state.
    const isLatest = (): boolean => request === latestFetch;
    isLoading.value = true;
    error.value = null;
    try {
      const result = await cartApi.getCart();
      if (isLatest() && pendingQuantityUpdates.value === 0) {
        cart.value = result;
      }
    } catch (fetchError) {
      if (isLatest()) {
        error.value = fetchError;
      }
    } finally {
      if (isLatest()) {
        isLoading.value = false;
        inFlightFetch = null;
      }
    }
  }

  function refresh(): Promise<void> {
    const request = {};
    latestFetch = request;
    inFlightFetch = load(request);
    return inFlightFetch;
  }

  function ensureLoaded(): Promise<void> {
    if (!auth.isAuthenticated) {
      return Promise.resolve();
    }
    return inFlightFetch ?? refresh();
  }

  function dropInFlightFetch(): void {
    latestFetch = null;
    inFlightFetch = null;
    isLoading.value = false;
  }

  async function addItem(payload: CartItemPayload): Promise<CartItem> {
    const startedIn = session;
    const item = await cartApi.addItem(payload);
    if (startedIn === session) {
      cart.value = upsertCartItem(cart.value, item);
      await refresh();
    }
    return item;
  }

  async function updateQuantity(payload: CartItemPayload): Promise<CartItem | null> {
    const startedIn = session;
    const previousCart = cart.value;
    pendingQuantityUpdates.value += 1;
    dropInFlightFetch();
    cart.value = setItemQuantity(cart.value, payload.pizzaId, payload.quantity);
    try {
      const item = await cartApi.updateItemQuantity(payload);
      if (item && startedIn === session) {
        cart.value = upsertCartItem(cart.value, item);
      }
      return item;
    } catch (updateError) {
      if (previousCart && startedIn === session) {
        cart.value = previousCart;
      }
      throw updateError;
    } finally {
      if (startedIn === session) {
        pendingQuantityUpdates.value -= 1;
        if (pendingQuantityUpdates.value === 0) {
          await refresh();
        }
      }
    }
  }

  async function removeItem(pizzaId: string): Promise<void> {
    const startedIn = session;
    await cartApi.removeItem(pizzaId);
    if (startedIn === session) {
      await refresh();
    }
  }

  async function clear(): Promise<void> {
    const startedIn = session;
    await cartApi.clearCart();
    if (startedIn === session) {
      await refresh();
    }
  }

  async function applyPromocode(code: string): Promise<Cart> {
    const startedIn = session;
    const updatedCart = await cartApi.applyPromocode(code);
    if (startedIn === session) {
      cart.value = updatedCart;
    }
    return updatedCart;
  }

  async function removePromocode(): Promise<Cart> {
    const startedIn = session;
    const updatedCart = await cartApi.removePromocode();
    if (startedIn === session) {
      cart.value = updatedCart;
    }
    return updatedCart;
  }

  async function placeOrder(payload: CreateOrderPayload): Promise<Order> {
    const startedIn = session;
    const order = await createOrder(payload);
    if (startedIn === session) {
      cart.value = emptied(cart.value);
      clearTimeout(refreshAfterOrderTimer);
      refreshAfterOrderTimer = setTimeout(() => {
        refresh().catch(logError("Cart refetch after order"));
      }, CART_CLEAR_REFETCH_DELAY_MS);
    }
    return order;
  }

  function $reset(): void {
    session = {};
    clearTimeout(refreshAfterOrderTimer);
    refreshAfterOrderTimer = undefined;
    dropInFlightFetch();
    cart.value = null;
    error.value = null;
    pendingQuantityUpdates.value = 0;
  }

  registerStoreReset("cart", $reset);

  return {
    cart,
    isLoading,
    error,
    pendingQuantityUpdates,
    itemCount,
    ensureLoaded,
    refresh,
    addItem,
    updateQuantity,
    removeItem,
    clear,
    applyPromocode,
    removePromocode,
    placeOrder,
    $reset,
  };
});

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(useCartStore, import.meta.hot));
}
