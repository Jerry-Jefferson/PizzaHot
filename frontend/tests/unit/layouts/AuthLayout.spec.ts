import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import PrimeVue from "primevue/config";
import { beforeEach, describe, expect, it } from "vitest";
import { createMemoryHistory, createRouter } from "vue-router";

import LanguageSwitch from "@/components/layout/LanguageSwitch.vue";
import AuthLayout from "@/layouts/AuthLayout.vue";
import { routes } from "@/router/routes";
import { useLocaleStore } from "@/stores/locale";
import { LOCALE_STORAGE_KEY } from "@/utils/constants/locale.constants";

async function setup() {
  const pinia = createPinia();
  setActivePinia(pinia);
  const router = createRouter({ history: createMemoryHistory(), routes });
  await router.push("/");
  return mount(AuthLayout, {
    slots: { default: "<p>Form</p>" },
    global: { plugins: [pinia, router, PrimeVue] },
  });
}

beforeEach(() => {
  localStorage.clear();
});

describe("AuthLayout", () => {
  it("renders the form in the form panel", async () => {
    expect((await setup()).get("main").text()).toContain("Form");
  });

  it("shows the language switch in the form panel header", async () => {
    const wrapper = await setup();

    expect(wrapper.find("main > header [data-test='language-switch']").exists()).toBe(true);
    expect(wrapper.get("[data-test='language-code']").text()).toBe("EN");
  });

  it("shows the stored language in the switch", async () => {
    localStorage.setItem(LOCALE_STORAGE_KEY, "de");

    const wrapper = await setup();

    expect(wrapper.get("[data-test='language-code']").text()).toBe("DE");
  });

  it("saves a language picked in the switch to the shared store", async () => {
    const wrapper = await setup();

    wrapper.findComponent(LanguageSwitch).vm.$emit("update:modelValue", "de");
    await flushPromises();

    expect(useLocaleStore().locale).toBe("de");
    expect(localStorage.getItem(LOCALE_STORAGE_KEY)).toBe("de");
    expect(wrapper.get("[data-test='language-code']").text()).toBe("DE");
  });
});
