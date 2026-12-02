import { createPinia, setActivePinia } from "pinia";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import * as cartApi from "@/services/api/cart";
import * as ordersApi from "@/services/api/orders";
import { useAuthStore } from "@/stores/auth";
import { useCartStore } from "@/stores/cart";
import { resetAllStores } from "@/stores/reset-stores";
import type { Cart, CartItem } from "@/types/cart.types";
import type { CreateOrderPayload, Order } from "@/types/order.types";
import type { User } from "@/types/user.types";
import { CART_CLEAR_REFETCH_DELAY_MS } from "@/utils/constants/order.constants";

vi.mock("@/services/api/cart", () => ({
  getCart: vi.fn(),
  addItem: vi.fn(),
  updateItemQuantity: vi.fn(),
  removeItem: vi.fn(),
  clearCart: vi.fn(),
  applyPromocode: vi.fn(),
  removePromocode: vi.fn(),
}));
vi.mock("@/services/api/orders", () => ({ createOrder: vi.fn() }));
vi.mock("@/services/api/auth", () => ({
  me: vi.fn(),
  signIn: vi.fn(),
  signUp: vi.fn(),
  signOut: vi.fn(),
}));

const item = (pizzaId: string, quantity: number): CartItem => ({
  id: `item-${pizzaId}`,
  pizza: { id: pizzaId, name: `Pizza ${pizzaId}`, price: 10, image: null },
  quantity,
});

const cartWith = (...cartItems: CartItem[]): Cart => ({
  id: "c1",
  cartItems,
  promocode: null,
  totalPrice: 10 * cartItems.reduce((sum, cartItem) => sum + cartItem.quantity, 0),
  discountAmount: 0,
  finalPrice: 10 * cartItems.reduce((sum, cartItem) => sum + cartItem.quantity, 0),
  createdAt: "",
  updatedAt: "",
});

const ORDER_PAYLOAD = { delivery: "pickup", paymentMethod: "cash", comment: null } as const;

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((onResolve, onReject) => {
    resolve = onResolve;
    reject = onReject;
  });
  return { promise, resolve, reject };
}

function signIn(id = "u1"): void {
  useAuthStore().setUser({ id, role: "user", email: `${id}@x.io` } as User);
}

async function loadedCart(cart: Cart) {
  signIn();
  vi.mocked(cartApi.getCart).mockResolvedValueOnce(cart);
  const store = useCartStore();
  await store.ensureLoaded();
  vi.mocked(cartApi.getCart).mockClear();
  return store;
}

beforeEach(() => {
  setActivePinia(createPinia());
  vi.resetAllMocks();
});

afterEach(() => {
  resetAllStores();
  vi.useRealTimers();
});

describe("cart store", () => {
  describe("ensureLoaded", () => {
    it("does nothing for a guest", async () => {
      const store = useCartStore();

      await store.ensureLoaded();

      expect(cartApi.getCart).not.toHaveBeenCalled();
      expect(store.cart).toBeNull();
    });

    it("loads the cart for a signed-in user", async () => {
      signIn();
      vi.mocked(cartApi.getCart).mockResolvedValue(cartWith(item("p1", 2)));
      const store = useCartStore();

      const loading = store.ensureLoaded();

      expect(store.isLoading).toBe(true);
      await loading;
      expect(store.cart).toEqual(cartWith(item("p1", 2)));
      expect(store.isLoading).toBe(false);
    });

    it("makes one request for concurrent calls", async () => {
      signIn();
      vi.mocked(cartApi.getCart).mockResolvedValue(cartWith());
      const store = useCartStore();

      await Promise.all([store.ensureLoaded(), store.ensureLoaded()]);

      expect(cartApi.getCart).toHaveBeenCalledOnce();
    });

    it("loads again once the earlier request has finished", async () => {
      const store = await loadedCart(cartWith());
      vi.mocked(cartApi.getCart).mockResolvedValue(cartWith(item("p1", 1)));

      await store.ensureLoaded();

      expect(cartApi.getCart).toHaveBeenCalledOnce();
      expect(store.cart).toEqual(cartWith(item("p1", 1)));
    });

    it("stores the error and keeps the previously loaded cart", async () => {
      const failure = new Error("Network Error");
      const store = await loadedCart(cartWith(item("p1", 1)));
      vi.mocked(cartApi.getCart).mockRejectedValue(failure);

      await store.refresh();

      expect(store.error).toBe(failure);
      expect(store.cart).toEqual(cartWith(item("p1", 1)));
    });
  });

  describe("itemCount", () => {
    it("adds up the quantities", async () => {
      const store = await loadedCart(cartWith(item("p1", 2), item("p2", 3)));

      expect(store.itemCount).toBe(5);
    });

    it("is 0 before the cart is loaded", () => {
      expect(useCartStore().itemCount).toBe(0);
    });
  });

  describe("addItem", () => {
    it("adds the returned item, then refreshes the cart", async () => {
      const store = await loadedCart(cartWith(item("p1", 1)));
      vi.mocked(cartApi.addItem).mockResolvedValue(item("p2", 1));
      const refreshed = deferred<Cart>();
      vi.mocked(cartApi.getCart).mockReturnValue(refreshed.promise);

      const adding = store.addItem({ pizzaId: "p2", quantity: 1 });
      await vi.waitFor(() => {
        expect(cartApi.getCart).toHaveBeenCalledOnce();
      });

      expect(store.cart?.cartItems).toEqual([item("p1", 1), item("p2", 1)]);
      refreshed.resolve(cartWith(item("p1", 1), item("p2", 1)));
      await expect(adding).resolves.toEqual(item("p2", 1));
      expect(store.cart?.totalPrice).toBe(20);
    });

    it("replaces an item that is already in the cart", async () => {
      const store = await loadedCart(cartWith(item("p1", 1)));
      vi.mocked(cartApi.addItem).mockResolvedValue(item("p1", 3));
      const refreshed = deferred<Cart>();
      vi.mocked(cartApi.getCart).mockReturnValue(refreshed.promise);

      const adding = store.addItem({ pizzaId: "p1", quantity: 2 });
      await vi.waitFor(() => {
        expect(store.cart?.cartItems).toEqual([item("p1", 3)]);
      });

      refreshed.resolve(cartWith(item("p1", 3)));
      await adding;
    });

    it("rethrows a failed add without touching the cart", async () => {
      const failure = new Error("Unavailable");
      const store = await loadedCart(cartWith(item("p1", 1)));
      vi.mocked(cartApi.addItem).mockRejectedValue(failure);

      await expect(store.addItem({ pizzaId: "p2", quantity: 1 })).rejects.toBe(failure);

      expect(store.cart).toEqual(cartWith(item("p1", 1)));
      expect(cartApi.getCart).not.toHaveBeenCalled();
    });
  });

  describe("updateQuantity", () => {
    it("changes the quantity before the server answers", async () => {
      const store = await loadedCart(cartWith(item("p1", 1), item("p2", 1)));
      const update = deferred<CartItem | null>();
      vi.mocked(cartApi.updateItemQuantity).mockReturnValue(update.promise);
      vi.mocked(cartApi.getCart).mockResolvedValue(cartWith(item("p1", 3), item("p2", 1)));

      const updating = store.updateQuantity({ pizzaId: "p1", quantity: 3 });

      expect(store.cart?.cartItems).toEqual([item("p1", 3), item("p2", 1)]);
      update.resolve(item("p1", 3));
      await updating;
      expect(cartApi.getCart).toHaveBeenCalledOnce();
    });

    it("removes an item whose quantity drops to 0", async () => {
      const store = await loadedCart(cartWith(item("p1", 1), item("p2", 1)));
      const update = deferred<CartItem | null>();
      vi.mocked(cartApi.updateItemQuantity).mockReturnValue(update.promise);
      vi.mocked(cartApi.getCart).mockResolvedValue(cartWith(item("p2", 1)));

      const updating = store.updateQuantity({ pizzaId: "p1", quantity: 0 });

      expect(store.cart?.cartItems).toEqual([item("p2", 1)]);
      update.resolve(null);
      await updating;
    });

    it("rolls the cart back and rethrows when the server refuses", async () => {
      const failure = new Error("Server error");
      const before = cartWith(item("p1", 1));
      const store = await loadedCart(before);
      vi.mocked(cartApi.updateItemQuantity).mockRejectedValue(failure);
      const refreshed = deferred<Cart>();
      vi.mocked(cartApi.getCart).mockReturnValue(refreshed.promise);

      const updating = store.updateQuantity({ pizzaId: "p1", quantity: 5 });
      const outcome = updating.catch((error: unknown) => error);
      await vi.waitFor(() => {
        expect(cartApi.getCart).toHaveBeenCalledOnce();
      });

      expect(store.cart).toEqual(before);
      refreshed.resolve(before);
      expect(await outcome).toBe(failure);
    });

    it("refreshes only once, after the last of two overlapping updates", async () => {
      const store = await loadedCart(cartWith(item("p1", 1)));
      const firstUpdate = deferred<CartItem | null>();
      const secondUpdate = deferred<CartItem | null>();
      vi.mocked(cartApi.updateItemQuantity)
        .mockReturnValueOnce(firstUpdate.promise)
        .mockReturnValueOnce(secondUpdate.promise);
      vi.mocked(cartApi.getCart).mockResolvedValue(cartWith(item("p1", 3)));

      const first = store.updateQuantity({ pizzaId: "p1", quantity: 2 });
      const second = store.updateQuantity({ pizzaId: "p1", quantity: 3 });
      firstUpdate.resolve(item("p1", 2));
      await first;

      expect(cartApi.getCart).not.toHaveBeenCalled();
      expect(store.pendingQuantityUpdates).toBe(1);

      secondUpdate.resolve(item("p1", 3));
      await second;

      expect(cartApi.getCart).toHaveBeenCalledOnce();
      expect(store.pendingQuantityUpdates).toBe(0);
      expect(store.cart?.cartItems).toEqual([item("p1", 3)]);
    });

    it("drops a refresh that answers while an update is pending", async () => {
      const store = await loadedCart(cartWith(item("p1", 1)));
      const update = deferred<CartItem | null>();
      vi.mocked(cartApi.updateItemQuantity).mockReturnValue(update.promise);
      vi.mocked(cartApi.getCart).mockResolvedValueOnce(cartWith(item("p1", 1)));

      const updating = store.updateQuantity({ pizzaId: "p1", quantity: 4 });
      await store.refresh();

      expect(store.cart?.cartItems).toEqual([item("p1", 4)]);

      vi.mocked(cartApi.getCart).mockResolvedValueOnce(cartWith(item("p1", 4)));
      update.resolve(item("p1", 4));
      await updating;
    });

    it("drops a refresh that started before the update and answers after it", async () => {
      const store = await loadedCart(cartWith(item("p1", 1)));
      const staleFetch = deferred<Cart>();
      vi.mocked(cartApi.getCart)
        .mockReturnValueOnce(staleFetch.promise)
        .mockResolvedValueOnce(cartWith(item("p1", 4)));
      vi.mocked(cartApi.updateItemQuantity).mockResolvedValue(item("p1", 4));

      const refreshing = store.refresh();
      await store.updateQuantity({ pizzaId: "p1", quantity: 4 });
      staleFetch.resolve(cartWith(item("p1", 1)));
      await refreshing;

      expect(store.cart?.cartItems).toEqual([item("p1", 4)]);
      expect(store.isLoading).toBe(false);
    });
  });

  describe("removeItem and clear", () => {
    it("removes a pizza, then refreshes the cart", async () => {
      const store = await loadedCart(cartWith(item("p1", 1), item("p2", 1)));
      vi.mocked(cartApi.removeItem).mockResolvedValue();
      vi.mocked(cartApi.getCart).mockResolvedValue(cartWith(item("p2", 1)));

      await store.removeItem("p1");

      expect(cartApi.removeItem).toHaveBeenCalledWith("p1");
      expect(store.cart?.cartItems).toEqual([item("p2", 1)]);
    });

    it("clears the cart, then refreshes it", async () => {
      const store = await loadedCart(cartWith(item("p1", 1)));
      vi.mocked(cartApi.clearCart).mockResolvedValue();
      vi.mocked(cartApi.getCart).mockResolvedValue(cartWith());

      await store.clear();

      expect(cartApi.clearCart).toHaveBeenCalledOnce();
      expect(store.cart?.cartItems).toEqual([]);
    });

    it("rethrows a failed removal without refreshing", async () => {
      const failure = new Error("Server error");
      const store = await loadedCart(cartWith(item("p1", 1)));
      vi.mocked(cartApi.removeItem).mockRejectedValue(failure);

      await expect(store.removeItem("p1")).rejects.toBe(failure);

      expect(cartApi.getCart).not.toHaveBeenCalled();
    });
  });

  describe("promo codes", () => {
    it("replaces the cart with the one returned for an applied code", async () => {
      const discounted = { ...cartWith(item("p1", 2)), discountAmount: 4, finalPrice: 16 };
      const store = await loadedCart(cartWith(item("p1", 2)));
      vi.mocked(cartApi.applyPromocode).mockResolvedValue(discounted);

      await expect(store.applyPromocode("WELCOME20")).resolves.toEqual(discounted);

      expect(cartApi.applyPromocode).toHaveBeenCalledWith("WELCOME20");
      expect(store.cart).toEqual(discounted);
    });

    it("replaces the cart with the one returned after removing the code", async () => {
      const store = await loadedCart({ ...cartWith(item("p1", 2)), discountAmount: 4 });
      vi.mocked(cartApi.removePromocode).mockResolvedValue(cartWith(item("p1", 2)));

      await store.removePromocode();

      expect(store.cart).toEqual(cartWith(item("p1", 2)));
    });

    it("rethrows an invalid code and keeps the cart", async () => {
      const failure = new Error("Invalid code");
      const store = await loadedCart(cartWith(item("p1", 2)));
      vi.mocked(cartApi.applyPromocode).mockRejectedValue(failure);

      await expect(store.applyPromocode("NOPE")).rejects.toBe(failure);

      expect(store.cart).toEqual(cartWith(item("p1", 2)));
    });
  });

  describe("placeOrder", () => {
    it("empties the cart at once and refreshes it after the delay", async () => {
      const store = await loadedCart({ ...cartWith(item("p1", 2)), discountAmount: 2 });
      vi.mocked(ordersApi.createOrder).mockResolvedValue({ id: "o1" } as Order);
      vi.mocked(cartApi.getCart).mockResolvedValue(cartWith());
      vi.useFakeTimers();

      await expect(store.placeOrder(ORDER_PAYLOAD as CreateOrderPayload)).resolves.toEqual({
        id: "o1",
      });

      expect(ordersApi.createOrder).toHaveBeenCalledWith(ORDER_PAYLOAD);
      expect(store.cart).toMatchObject({
        cartItems: [],
        promocode: null,
        totalPrice: 0,
        discountAmount: 0,
        finalPrice: 0,
      });
      expect(cartApi.getCart).not.toHaveBeenCalled();

      await vi.advanceTimersByTimeAsync(CART_CLEAR_REFETCH_DELAY_MS);

      expect(cartApi.getCart).toHaveBeenCalledOnce();
    });

    it("rethrows a failed order and keeps the cart", async () => {
      const failure = new Error("Unavailable pizza");
      const store = await loadedCart(cartWith(item("p1", 2)));
      vi.mocked(ordersApi.createOrder).mockRejectedValue(failure);

      await expect(store.placeOrder(ORDER_PAYLOAD as CreateOrderPayload)).rejects.toBe(failure);

      expect(store.cart).toEqual(cartWith(item("p1", 2)));
    });
  });

  describe("$reset", () => {
    it("clears the cart when every store is reset", async () => {
      const store = await loadedCart(cartWith(item("p1", 2)));

      resetAllStores();

      expect(store.cart).toBeNull();
      expect(store.itemCount).toBe(0);
      expect(store.pendingQuantityUpdates).toBe(0);
    });

    it("cancels the refresh scheduled after an order", async () => {
      const store = await loadedCart(cartWith(item("p1", 2)));
      vi.mocked(ordersApi.createOrder).mockResolvedValue({ id: "o1" } as Order);
      vi.useFakeTimers();
      await store.placeOrder(ORDER_PAYLOAD);

      store.$reset();
      await vi.advanceTimersByTimeAsync(CART_CLEAR_REFETCH_DELAY_MS);

      expect(cartApi.getCart).not.toHaveBeenCalled();
    });

    it("ignores an add that finishes after the reset", async () => {
      const store = await loadedCart(cartWith());
      const adding = deferred<CartItem>();
      vi.mocked(cartApi.addItem).mockReturnValue(adding.promise);

      const pendingAdd = store.addItem({ pizzaId: "p1", quantity: 1 });
      store.$reset();
      adding.resolve(item("p1", 1));
      await pendingAdd;

      expect(store.cart).toBeNull();
      expect(cartApi.getCart).not.toHaveBeenCalled();
    });

    it("keeps the pending-update counter at 0 when an update finishes after the reset", async () => {
      const store = await loadedCart(cartWith(item("p1", 1)));
      const update = deferred<CartItem | null>();
      vi.mocked(cartApi.updateItemQuantity).mockReturnValue(update.promise);

      const updating = store.updateQuantity({ pizzaId: "p1", quantity: 2 });
      store.$reset();
      update.resolve(item("p1", 2));
      await updating;

      expect(store.pendingQuantityUpdates).toBe(0);
      expect(store.cart).toBeNull();
    });
  });
});
