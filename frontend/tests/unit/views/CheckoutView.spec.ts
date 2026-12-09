import { flushPromises, mount, type VueWrapper } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import PrimeVue from "primevue/config";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createMemoryHistory, createRouter } from "vue-router";

import { routes } from "@/router/routes";
import * as authApi from "@/services/api/auth";
import * as cartApi from "@/services/api/cart";
import * as ordersApi from "@/services/api/orders";
import { ApiError } from "@/services/errors";
import { useAuthStore } from "@/stores/auth";
import { useCartStore } from "@/stores/cart";
import { resetAllStores } from "@/stores/helpers/reset-stores";
import type { Cart, CartItem } from "@/types/cart.types";
import type { ErrorParams, FieldErrors } from "@/types/form.types";
import type { Order } from "@/types/order.types";
import { DiscountMode } from "@/types/promocode.types";
import type { User } from "@/types/user.types";
import { CART_CLEAR_REFETCH_DELAY_MS } from "@/utils/constants/order.constants";
import CheckoutView from "@/views/CheckoutView.vue";

vi.mock("@/services/api/cart", () => ({ getCart: vi.fn() }));
vi.mock("@/services/api/orders", () => ({ createOrder: vi.fn(), listMyOrders: vi.fn() }));
vi.mock("@/services/api/auth", () => ({
  me: vi.fn(),
  signIn: vi.fn(),
  signUp: vi.fn(),
  signOut: vi.fn(),
}));

const { toastAdd } = vi.hoisted(() => ({ toastAdd: vi.fn() }));
vi.mock("primevue/usetoast", () => ({ useToast: () => ({ add: toastAdd }) }));

vi.stubGlobal(
  "ResizeObserver",
  class {
    observe = vi.fn();
    unobserve = vi.fn();
    disconnect = vi.fn();
  }
);

const USER = { id: "u1", role: "user", email: "a@b.c", isEmailVerified: true } as User;

const item = (
  pizzaId: string,
  name: string,
  price: number,
  quantity: number,
  image: string | null = null
): CartItem => ({
  id: `item-${pizzaId}`,
  pizza: { id: pizzaId, name, price, image },
  quantity,
});

const CART: Cart = {
  id: "c1",
  cartItems: [item("p1", "Margherita", 12.5, 2), item("p2", "Diavola", 15, 1)],
  promocode: {
    id: "pr1",
    code: "WELCOME20",
    discount: 20,
    discountMode: DiscountMode.PERCENTAGE,
    validTill: "2030-01-01T00:00:00.000Z",
  },
  totalPrice: 40,
  discountAmount: 8,
  finalPrice: 32,
  createdAt: "",
  updatedAt: "",
};

const ORDER_ID = "22222222-2222-4222-8222-222222222222";

const httpError = (
  status: number,
  code: string | undefined,
  message: string,
  { params, fieldErrors }: { params?: ErrorParams; fieldErrors?: FieldErrors } = {}
): ApiError => new ApiError(message, { status, code, params, fieldErrors });

const ROUTE_CHUNK_TIMEOUT = { timeout: 5_000 };

let wrapper: VueWrapper | undefined;

async function setup() {
  const pinia = createPinia();
  setActivePinia(pinia);
  useAuthStore().user = USER;
  const router = createRouter({ history: createMemoryHistory(), routes });
  await router.push("/checkout");
  wrapper = mount(CheckoutView, {
    attachTo: document.body,
    global: { plugins: [pinia, router, PrimeVue] },
  });
  await flushPromises();
  return { wrapper, router };
}

const placeOrder = async (target: VueWrapper) => {
  await target.get("form").trigger("submit");
  await flushPromises();
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(cartApi.getCart).mockResolvedValue(CART);
  vi.mocked(ordersApi.createOrder).mockResolvedValue({ id: ORDER_ID } as Order);
});

afterEach(() => {
  resetAllStores();
  vi.useRealTimers();
  wrapper?.unmount();
  wrapper = undefined;
  document.body.innerHTML = "";
});

describe("CheckoutView", () => {
  it("shows the items, totals and the place-order button with the final price", async () => {
    const { wrapper } = await setup();

    expect(wrapper.get("h1").text()).toBe("Checkout");
    expect(wrapper.findAll("[data-test='checkout-item']").map((row) => row.text())).toEqual([
      "Margherita ×2$25.00",
      "Diavola ×1$15.00",
    ]);
    expect(wrapper.get("[data-test='summary-discount']").text()).toBe("Discount (WELCOME20)−$8.00");
    expect(wrapper.get("button[type='submit']").text()).toBe("Place order · $32.00");
    expect(wrapper.text()).toContain("By placing your order you agree to our terms of service.");
    expect(wrapper.get("a[aria-label='Back to cart']").attributes("href")).toBe("/cart");
  });

  it("shows each pizza's image next to its row", async () => {
    vi.mocked(cartApi.getCart).mockResolvedValue({
      ...CART,
      cartItems: [
        item("p1", "Margherita", 12.5, 2, "/uploads/pizzas/p1.png"),
        item("p2", "Diavola", 15, 1),
      ],
    });

    const { wrapper } = await setup();

    const rows = wrapper.findAll("[data-test='checkout-item']").map((row) => row.element);
    expect(rows.map((row) => row.querySelector("[data-test='order-item-image']")?.getAttribute("src") ?? null)).toEqual(["/uploads/pizzas/p1.png", null]);
  });

  it("redirects to the cart when the cart is empty", async () => {
    vi.mocked(cartApi.getCart).mockResolvedValue({ ...CART, cartItems: [] });
    const { router } = await setup();

    await vi.waitFor(() => {
      expect(router.currentRoute.value.name).toBe("cart");
    }, ROUTE_CHUNK_TIMEOUT);
  });

  it("shows the address only for delivery and switches the instructions label", async () => {
    const { wrapper } = await setup();

    expect(wrapper.find("#checkout-address").exists()).toBe(true);
    expect(wrapper.text()).toContain("Delivery instructions (optional)");

    await wrapper.get("input[value='pickup']").setValue(true);

    expect(wrapper.find("#checkout-address").exists()).toBe(false);
    expect(wrapper.text()).toContain("Notes for pickup (optional)");
  });

  it("requires an address for delivery and focuses it", async () => {
    const { wrapper } = await setup();

    await placeOrder(wrapper);

    expect(wrapper.get("#checkout-address-message").text()).toBe(
      "Address is required for delivery"
    );
    expect(document.activeElement?.id).toBe("checkout-address");
    expect(ordersApi.createOrder).not.toHaveBeenCalled();
  });

  it("places a delivery order and opens it with the placed banner", async () => {
    const { wrapper, router } = await setup();

    await wrapper.get("#checkout-address").setValue(" 1 Pizza Street ");
    await wrapper.get("#checkout-comment").setValue("Ring twice");
    await wrapper.get("input[value='cash']").setValue(true);
    await placeOrder(wrapper);

    expect(ordersApi.createOrder).toHaveBeenCalledWith({
      delivery: "delivery",
      paymentMethod: "cash",
      address: "1 Pizza Street",
      comment: "Ring twice",
    });
    await vi.waitFor(() => {
      expect(router.currentRoute.value.name).toBe("my-order-details");
    }, ROUTE_CHUNK_TIMEOUT);
    expect(router.currentRoute.value.params.id).toBe(ORDER_ID);
    expect(router.currentRoute.value.query.placed).toBe("1");
    expect(useCartStore().cart?.cartItems).toEqual([]);
  });

  it("places a pickup order without an address", async () => {
    const { wrapper } = await setup();

    await wrapper.get("input[value='pickup']").setValue(true);
    await placeOrder(wrapper);

    expect(ordersApi.createOrder).toHaveBeenCalledWith({
      delivery: "pickup",
      paymentMethod: "card_online",
      comment: null,
    });
  });

  it("empties the cart at once and refetches it once the server cleared it", async () => {
    const { wrapper } = await setup();
    vi.mocked(cartApi.getCart).mockClear();
    vi.mocked(cartApi.getCart).mockResolvedValue({ ...CART, cartItems: [] });
    vi.useFakeTimers();

    await wrapper.get("input[value='pickup']").setValue(true);
    await wrapper.get("form").trigger("submit");
    await vi.advanceTimersByTimeAsync(0);

    expect(useCartStore().cart?.cartItems).toEqual([]);
    expect(useCartStore().cart?.finalPrice).toBe(0);
    expect(cartApi.getCart).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(CART_CLEAR_REFETCH_DELAY_MS);

    expect(cartApi.getCart).toHaveBeenCalledOnce();
  });

  it("does not submit twice while the order is being placed", async () => {
    vi.mocked(ordersApi.createOrder).mockReturnValue(new Promise(() => undefined));
    const { wrapper } = await setup();

    await wrapper.get("input[value='pickup']").setValue(true);
    await wrapper.get("form").trigger("submit");
    await wrapper.get("form").trigger("submit");
    await flushPromises();

    expect(ordersApi.createOrder).toHaveBeenCalledOnce();
    expect(wrapper.get("button[type='submit']").attributes()).toHaveProperty("disabled");
  });

  it("shows the verification banner inline when the email is not verified", async () => {
    vi.mocked(ordersApi.createOrder).mockRejectedValue(
      httpError(403, "AUTH_EMAIL_NOT_VERIFIED", "Email is not verified")
    );
    const { wrapper, router } = await setup();
    useAuthStore().user = { ...USER, isEmailVerified: false };

    await wrapper.get("input[value='pickup']").setValue(true);
    await placeOrder(wrapper);

    const banner = wrapper.get("[data-test='email-verification-banner']");
    expect(banner.text()).toContain("Verify your email to place orders.");
    expect(router.currentRoute.value.name).toBe("checkout");
    expect(toastAdd).not.toHaveBeenCalled();

    vi.mocked(authApi.me).mockResolvedValue(USER);
    await banner.get("button").trigger("click");
    await flushPromises();

    expect(wrapper.find("[data-test='email-verification-banner']").exists()).toBe(false);
  });

  it("shows an unavailable-pizza error with a link back to the cart", async () => {
    vi.mocked(ordersApi.createOrder).mockRejectedValue(
      httpError(400, "PIZZA_UNAVAILABLE", 'Pizza "p2" is no longer available', {
        params: { pizzaId: "p2" },
      })
    );
    const { wrapper } = await setup();

    await wrapper.get("input[value='pickup']").setValue(true);
    await placeOrder(wrapper);

    const alert = wrapper.get("[data-test='order-error']");
    expect(alert.text()).toContain("This pizza is no longer available.");
    expect(alert.get("a").attributes("href")).toBe("/cart");
    expect(toastAdd).toHaveBeenCalledWith(
      expect.objectContaining({ severity: "error", detail: "This pizza is no longer available." })
    );
    expect(wrapper.get("button[type='submit']").attributes()).not.toHaveProperty("disabled");
  });

  it("puts server field errors on the matching field", async () => {
    vi.mocked(ordersApi.createOrder).mockRejectedValue(
      httpError(400, "VALIDATION_FAILED", "Validation failed", {
        fieldErrors: {
          address: [
            {
              code: "validation.maxLength",
              params: { max: 255 },
              message: "Address must be at most 255 characters",
            },
          ],
        },
      })
    );
    const { wrapper } = await setup();

    await wrapper.get("#checkout-address").setValue("1 Pizza Street");
    await placeOrder(wrapper);

    expect(wrapper.get("#checkout-address-message").text()).toBe("Must be at most 255 characters");
    expect(wrapper.find("[data-test='order-error']").exists()).toBe(false);
  });
});
