import { mount, type VueWrapper } from "@vue/test-utils";
import PrimeVue from "primevue/config";
import { describe, expect, it, vi } from "vitest";

import PizzaBasicInfoCard from "@/components/admin/PizzaBasicInfoCard.vue";
import type { Locale } from "@/types/locale.types";
import type { PizzaFormErrors } from "@/types/pizza.types";

import { createTestI18n } from "../../helpers/i18n";

vi.stubGlobal(
  "ResizeObserver",
  class {
    observe = vi.fn();
    unobserve = vi.fn();
    disconnect = vi.fn();
  }
);

function setup(errors: PizzaFormErrors = {}, price: number | null = 13.9, locale: Locale = "en") {
  const wrapper: VueWrapper = mount(PizzaBasicInfoCard, {
    props: {
      name: "Margherita",
      description: "Classic",
      price,
      errors,
      "onUpdate:name": (name: string) => wrapper.setProps({ name }),
    },
    global: { plugins: [PrimeVue, createTestI18n(locale)] },
  });
  return wrapper;
}

describe("PizzaBasicInfoCard", () => {
  it("shows the values, with the price to two decimals", () => {
    const wrapper = setup();

    expect(wrapper.get<HTMLInputElement>("#pizza-name").element.value).toBe("Margherita");
    expect(wrapper.get<HTMLTextAreaElement>("#pizza-description").element.value).toBe("Classic");
    expect(wrapper.get<HTMLInputElement>("#pizza-price").element.value).toBe("$13.90");
  });

  it("updates the name and reports blur", async () => {
    const wrapper = setup();

    await wrapper.get("#pizza-name").setValue("Diavola");
    await wrapper.get("#pizza-name").trigger("blur");

    expect(wrapper.emitted("update:name")?.[0]).toEqual(["Diavola"]);
    expect(wrapper.emitted("blur")?.[0]).toEqual(["name"]);
  });

  it("shows the field errors", () => {
    const wrapper = setup({
      name: "Name cannot be empty",
      price: "Price must be greater than 0",
    });

    expect(wrapper.text()).toContain("Name cannot be empty");
    expect(wrapper.text()).toContain("Price must be greater than 0");
    expect(wrapper.get("#pizza-name").attributes("aria-invalid")).toBe("true");
  });

  describe("in German", () => {
    it("translates the labels and formats the price as US dollars in German", () => {
      const wrapper = setup({}, 13.9, "de");

      expect(wrapper.text()).toContain("Grundangaben");
      expect(wrapper.text()).toContain("Beschreibung");
      expect(wrapper.get<HTMLInputElement>("#pizza-price").element.value).toBe("13,90 $");
    });
  });
});
