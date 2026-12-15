import { mount } from "@vue/test-utils";
import PrimeVue from "primevue/config";
import { describe, expect, it } from "vitest";
import { createMemoryHistory, createRouter } from "vue-router";

import AdminTopbar from "@/components/layout/AdminTopbar.vue";
import LanguageSwitch from "@/components/layout/LanguageSwitch.vue";
import { routes } from "@/router/routes";
import { LOCALE_OPTIONS } from "@/utils/constants/locale.constants";

function setup(pendingCount: number) {
  const router = createRouter({ history: createMemoryHistory(), routes });
  return mount(AdminTopbar, {
    props: { title: "Orders", pendingCount, locale: "en", localeOptions: LOCALE_OPTIONS },
    global: { plugins: [PrimeVue, router] },
  });
}

describe("AdminTopbar", () => {
  it("shows the page title", () => {
    expect(setup(0).get("h1").text()).toBe("Orders");
  });

  it("hides the pending pill at zero", () => {
    expect(setup(0).find("[data-test='pending-pill']").exists()).toBe(false);
  });

  it("links the pending pill to orders filtered by pending", () => {
    const pill = setup(3).get("[data-test='pending-pill']");

    expect(pill.text()).toBe("3 pending");
    expect(pill.attributes("href")).toBe("/admin/orders?status=pending");
  });

  it("emits openMenu from the mobile menu button", async () => {
    const wrapper = setup(0);

    await wrapper.get("[aria-label='Open navigation']").trigger("click");

    expect(wrapper.emitted("openMenu")).toHaveLength(1);
  });

  it("shows the language switch before the pending pill", () => {
    const wrapper = setup(3);

    const switchElement = wrapper.get("[data-test='language-switch']").element;
    const pill = wrapper.get("[data-test='pending-pill']").element;
    expect(switchElement.compareDocumentPosition(pill) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(wrapper.get("[data-test='language-code']").text()).toBe("EN");
  });

  it("forwards a language change as update:locale", () => {
    const wrapper = setup(0);

    wrapper.findComponent(LanguageSwitch).vm.$emit("update:modelValue", "de");

    expect(wrapper.emitted("update:locale")).toEqual([["de"]]);
  });
});
