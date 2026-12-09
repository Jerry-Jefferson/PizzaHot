import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import PrimeVue, { defaultOptions, usePrimeVue } from "primevue/config";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h } from "vue";
import { useI18n } from "vue-i18n";
import { createMemoryHistory, createRouter } from "vue-router";

import { useLocaleSync } from "@/composables/common/useLocaleSync";
import { type AppI18n, createAppI18n } from "@/i18n";
import { routes } from "@/router/routes";
import { useLocaleStore } from "@/stores/locale";
import { LOCALE_STORAGE_KEY } from "@/utils/constants/locale.constants";

const Host = defineComponent({
  setup() {
    useLocaleSync();
    const { t } = useI18n();
    const primevue = usePrimeVue();
    return () =>
      h("div", [
        h("span", { "data-test": "message" }, t("common.language")),
        h("span", { "data-test": "month" }, primevue.config.locale?.monthNames[0]),
      ]);
  },
});

async function setup(path = "/", i18n?: AppI18n) {
  const pinia = createPinia();
  setActivePinia(pinia);
  const router = createRouter({ history: createMemoryHistory(), routes });
  await router.push(path);
  const plugins = i18n ? [pinia, PrimeVue, router, i18n] : [pinia, PrimeVue, router];
  const wrapper = mount(Host, { global: { plugins } });
  await flushPromises();
  return { wrapper, router };
}

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  document.documentElement.lang = "en";
  document.title = "";
});

describe("useLocaleSync", () => {
  it("applies the stored locale on start", async () => {
    localStorage.setItem(LOCALE_STORAGE_KEY, "de");

    const { wrapper } = await setup();

    expect(document.documentElement.lang).toBe("de");
    expect(wrapper.get("[data-test='message']").text()).toBe("Sprache");
    expect(wrapper.get("[data-test='month']").text()).toBe("Januar");
  });

  it("keeps English and PrimeVue's default texts by default", async () => {
    const { wrapper } = await setup();

    expect(document.documentElement.lang).toBe("en");
    expect(wrapper.get("[data-test='message']").text()).toBe("Language");
    expect(wrapper.get("[data-test='month']").text()).toBe(defaultOptions.locale?.monthNames[0]);
  });

  it("follows a locale change in the store", async () => {
    const { wrapper } = await setup();

    useLocaleStore().setLocale("de");
    await flushPromises();

    expect(document.documentElement.lang).toBe("de");
    expect(wrapper.get("[data-test='message']").text()).toBe("Sprache");
    expect(wrapper.get("[data-test='month']").text()).toBe("Januar");
  });

  it("switches back to English", async () => {
    localStorage.setItem(LOCALE_STORAGE_KEY, "de");
    const { wrapper } = await setup();

    useLocaleStore().setLocale("en");
    await flushPromises();

    expect(document.documentElement.lang).toBe("en");
    expect(wrapper.get("[data-test='message']").text()).toBe("Language");
    expect(wrapper.get("[data-test='month']").text()).toBe("January");
  });

  describe("lazy messages", () => {
    it("loads the German messages before switching to German", async () => {
      const i18n = createAppI18n("en");
      const { wrapper } = await setup("/", i18n);

      useLocaleStore().setLocale("de");

      expect(document.documentElement.lang).toBe("en");
      await vi.dynamicImportSettled();
      await flushPromises();
      expect(document.documentElement.lang).toBe("de");
      expect(wrapper.get("[data-test='message']").text()).toBe("Sprache");
    });

    it("loads the German admin messages on an admin route", async () => {
      const i18n = createAppI18n("en");
      await setup("/admin/orders", i18n);

      useLocaleStore().setLocale("de");
      await vi.dynamicImportSettled();
      await flushPromises();

      expect(Object.keys(i18n.global.getLocaleMessage("de"))).toEqual(
        expect.arrayContaining(["common", "checkout", "admin"])
      );
    });

    it("loads no account or admin messages on a guest route", async () => {
      const i18n = createAppI18n("en");
      await setup("/", i18n);

      useLocaleStore().setLocale("de");
      await vi.dynamicImportSettled();
      await flushPromises();

      expect(Object.keys(i18n.global.getLocaleMessage("de"))).not.toContain("checkout");
      expect(Object.keys(i18n.global.getLocaleMessage("de"))).not.toContain("admin");
    });

    it("ends on the last locale when switches overlap", async () => {
      const i18n = createAppI18n("en");
      await setup("/", i18n);

      useLocaleStore().setLocale("de");
      useLocaleStore().setLocale("en");
      await vi.dynamicImportSettled();
      await flushPromises();

      expect(i18n.global.locale.value).toBe("en");
      expect(document.documentElement.lang).toBe("en");
    });
  });

  describe("document title", () => {
    it.each([
      ["/", "Menu · Pizzeria"],
      ["/does/not/exist", "Page not found · Pizzeria"],
      ["/admin/orders", "Orders · Pizzeria"],
    ])("titles %s after its route", async (path, title) => {
      await setup(path);

      expect(document.title).toBe(title);
    });

    it("follows navigation", async () => {
      const { router } = await setup("/");

      await router.push("/sign-in");
      await flushPromises();

      expect(document.title).toBe("Sign in · Pizzeria");
    });

    it("is translated when the locale changes", async () => {
      await setup("/admin/orders");

      useLocaleStore().setLocale("de");
      await flushPromises();

      expect(document.title).toBe("Bestellungen · Pizzeria");
    });
  });
});
