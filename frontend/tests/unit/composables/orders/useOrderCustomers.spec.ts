import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { defineComponent, ref } from "vue";

import { useOrderCustomers } from "@/composables/orders/useOrderCustomers";
import * as usersApi from "@/services/api/users";
import type { Order } from "@/types/order.types";
import type { User } from "@/types/user.types";

vi.mock("@/services/api/users", () => ({ listUsers: vi.fn(), getUser: vi.fn() }));

const user = (id: string): User => ({ id, name: `User ${id}`, email: `${id}@x.io` }) as User;
const order = (userId: string | null): Pick<Order, "userId"> => ({ userId });

async function setup(initial: Pick<Order, "userId">[]) {
  const pinia = createPinia();
  setActivePinia(pinia);
  const orders = ref(initial);
  let result!: ReturnType<typeof useOrderCustomers>;
  mount(
    defineComponent({
      setup: () => {
        result = useOrderCustomers(orders);
        return () => null;
      },
    }),
    { global: { plugins: [pinia] } }
  );
  await flushPromises();
  return { orders, ...result };
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(usersApi.getUser).mockImplementation((id) => Promise.resolve(user(id)));
});

describe("useOrderCustomers", () => {
  it("loads each customer once and skips orders without a user", async () => {
    const { customerOf } = await setup([order("u1"), order("u1"), order(null)]);

    expect(usersApi.getUser).toHaveBeenCalledTimes(1);
    expect(usersApi.getUser).toHaveBeenCalledWith("u1");
    expect(customerOf(order("u1"))).toEqual(user("u1"));
  });

  it("loads customers of orders added later", async () => {
    const { orders, customerOf } = await setup([order("u1")]);

    orders.value = [order("u1"), order("u2")];
    await flushPromises();

    expect(usersApi.getUser).toHaveBeenCalledTimes(2);
    expect(customerOf(order("u2"))).toEqual(user("u2"));
  });

  it("returns undefined for an order without a user", async () => {
    const { customerOf } = await setup([order(null)]);

    expect(customerOf(order(null))).toBeUndefined();
  });

  it("returns null for a customer that failed to load", async () => {
    vi.mocked(usersApi.getUser).mockRejectedValue(new Error("Not found"));

    const { customerOf, customers } = await setup([order("u9")]);

    expect(customerOf(order("u9"))).toBeNull();
    expect(customers.value.has("u9")).toBe(true);
  });
});
