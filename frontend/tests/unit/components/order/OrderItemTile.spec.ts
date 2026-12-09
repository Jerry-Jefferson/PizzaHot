import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";

import OrderItemTile from "@/components/order/OrderItemTile.vue";

describe("OrderItemTile", () => {
  it("shows the pizza image when there is one", () => {
    const wrapper = mount(OrderItemTile, { props: { image: "/uploads/pizzas/p1.png" } });

    expect(wrapper.get("[data-test='order-item-image']").attributes("src")).toBe(
      "/uploads/pizzas/p1.png"
    );
    expect(wrapper.find("[data-test='order-item-placeholder']").exists()).toBe(false);
  });

  it.each([null, undefined])("shows the pizza icon when the image is %s", (image) => {
    const wrapper = mount(OrderItemTile, { props: { image } });

    expect(wrapper.find("[data-test='order-item-image']").exists()).toBe(false);
    expect(wrapper.find("[data-test='order-item-placeholder']").exists()).toBe(true);
  });

  it("falls back to the pizza icon when the image fails to load", async () => {
    const wrapper = mount(OrderItemTile, { props: { image: "/uploads/pizzas/gone.png" } });

    await wrapper.get("[data-test='order-item-image']").trigger("error");

    expect(wrapper.find("[data-test='order-item-image']").exists()).toBe(false);
    expect(wrapper.find("[data-test='order-item-placeholder']").exists()).toBe(true);
  });

  it("tries again when a failed image is replaced by another one", async () => {
    const wrapper = mount(OrderItemTile, { props: { image: "/uploads/pizzas/gone.png" } });
    await wrapper.get("[data-test='order-item-image']").trigger("error");

    await wrapper.setProps({ image: "/uploads/pizzas/p2.png" });

    expect(wrapper.get("[data-test='order-item-image']").attributes("src")).toBe(
      "/uploads/pizzas/p2.png"
    );
  });

  it.each([
    ["sm", "size-10"],
    ["md", "size-14"],
  ] as const)("uses the %s size", (size, sizeClass) => {
    const wrapper = mount(OrderItemTile, { props: { image: "/uploads/pizzas/p1.png", size } });

    expect(wrapper.get("[data-test='order-item-image']").classes()).toContain(sizeClass);
  });
});
