import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import { defineComponent, h, nextTick } from "vue";
import { useI18n } from "vue-i18n";

import { useFormat } from "@/composables/common/useFormat";
import { createAppI18n } from "@/i18n";
import type { Locale } from "@/types/locale.types";

const NBSP = " ";

function setup(locale: Locale) {
  let switchLocale: (next: Locale) => void = () => undefined;
  const Host = defineComponent({
    setup() {
      const { formatPrice, formatMonthYear } = useFormat();
      const { locale: i18nLocale } = useI18n();
      switchLocale = (next) => {
        i18nLocale.value = next;
      };
      return () =>
        h("div", [
          h("span", { "data-test": "price" }, formatPrice(30)),
          h("span", { "data-test": "month" }, formatMonthYear(new Date(2024, 2, 15))),
        ]);
    },
  });
  const wrapper = mount(Host, { global: { plugins: [createAppI18n(locale)] } });
  return {
    wrapper,
    switchLocale: (next: Locale) => {
      switchLocale(next);
    },
  };
}

describe("useFormat", () => {
  it("formats in English by default", () => {
    const { wrapper } = setup("en");

    expect(wrapper.get("[data-test='price']").text()).toBe("$30.00");
    expect(wrapper.get("[data-test='month']").text()).toBe("Mar 2024");
  });

  it("formats in German, keeping US dollars", () => {
    const { wrapper } = setup("de");

    expect(wrapper.get("[data-test='price']").text()).toBe(`30,00${NBSP}$`);
    expect(wrapper.get("[data-test='month']").text()).toBe("März 2024");
  });

  it("re-renders when the locale changes", async () => {
    const { wrapper, switchLocale } = setup("en");

    switchLocale("de");
    await nextTick();

    expect(wrapper.get("[data-test='price']").text()).toBe(`30,00${NBSP}$`);
  });
});
