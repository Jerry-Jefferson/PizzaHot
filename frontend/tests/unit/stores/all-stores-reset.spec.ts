import { createPinia, setActivePinia, type StoreGeneric } from "pinia";
import { describe, expect, it } from "vitest";

import { useAllOrdersStore } from "@/stores/all-orders";
import { useAnalyticsStore } from "@/stores/analytics";
import { useCartStore } from "@/stores/cart";
import { useIngredientsStore } from "@/stores/ingredients";
import { useMyOrdersStore } from "@/stores/my-orders";
import { usePizzasStore } from "@/stores/pizzas";
import { usePromocodesStore } from "@/stores/promocodes";
import { useUserOrdersStore } from "@/stores/user-orders";
import { useUsersStore } from "@/stores/users";

const DIRTY = "dirty";

const STORES: [string, () => StoreGeneric][] = [
  ["all-orders", useAllOrdersStore],
  ["analytics", useAnalyticsStore],
  ["cart", useCartStore],
  ["ingredients", useIngredientsStore],
  ["my-orders", useMyOrdersStore],
  ["pizzas", usePizzasStore],
  ["promocodes", usePromocodesStore],
  ["user-orders", useUserOrdersStore],
  ["users", useUsersStore],
];

function freshState(useStore: () => StoreGeneric): Record<string, unknown> {
  setActivePinia(createPinia());
  return { ...useStore().$state };
}

describe("every server store", () => {
  it.each(STORES)("%s.$reset restores every piece of state", (_id, useStore) => {
    const initialState = freshState(useStore);
    setActivePinia(createPinia());
    const store = useStore();
    store.$patch((state) => {
      Object.keys(state).forEach((key) => {
        const value: unknown = state[key];
        if (value instanceof Map) {
          value.set(DIRTY, DIRTY);
        } else {
          state[key] = DIRTY;
        }
      });
    });

    store.$reset();

    expect({ ...store.$state }).toEqual(initialState);
  });
});
