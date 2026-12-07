import { flushPromises, mount, type VueWrapper } from "@vue/test-utils";
import PrimeVue from "primevue/config";
import Menu from "primevue/menu";
import { afterEach, describe, expect, it } from "vitest";

import LanguageSwitch from "@/components/layout/LanguageSwitch.vue";
import type { Locale } from "@/types/locale.types";
import { LOCALE_OPTIONS } from "@/utils/constants/locale.constants";

let wrapper: VueWrapper | undefined;

function setup(modelValue: Locale = "en"): VueWrapper {
  wrapper = mount(LanguageSwitch, {
    props: { modelValue, options: LOCALE_OPTIONS },
    attachTo: document.body,
    global: { plugins: [PrimeVue] },
  });
  return wrapper;
}

async function openMenu(switchWrapper: VueWrapper): Promise<void> {
  await switchWrapper.get("[data-test='language-trigger']").trigger("click");
  await flushPromises();
}

function findInBody(selector: string): HTMLElement | null {
  return document.body.querySelector<HTMLElement>(selector);
}

function triggerOf(switchWrapper: VueWrapper): ReturnType<VueWrapper["get"]> {
  return switchWrapper.get("[data-test='language-trigger']");
}

afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
  document.body.innerHTML = "";
});

describe("LanguageSwitch", () => {
  it("shows the code of the current locale on the trigger", async () => {
    const switchWrapper = setup("en");
    expect(switchWrapper.get("[data-test='language-code']").text()).toBe("EN");

    await switchWrapper.setProps({ modelValue: "de" });

    expect(switchWrapper.get("[data-test='language-code']").text()).toBe("DE");
    expect(triggerOf(switchWrapper).attributes("aria-label")).toBe("Language: DE");
  });

  it("starts closed with the trigger pointing at the menu", () => {
    const switchWrapper = setup();

    const trigger = triggerOf(switchWrapper);
    expect(trigger.attributes("aria-expanded")).toBe("false");
    expect(trigger.attributes("aria-haspopup")).toBe("menu");
    expect(trigger.attributes("aria-controls")).toBeTruthy();
    expect(findInBody("[data-test='language-option-en']")).toBeNull();
  });

  it("renders the menu with the trigger's aria-controls id on click", async () => {
    const switchWrapper = setup();

    await openMenu(switchWrapper);

    const menuId = triggerOf(switchWrapper).attributes("aria-controls") ?? "";
    expect(document.getElementById(menuId)).not.toBeNull();
  });

  it("reflects the menu's open state on the trigger", async () => {
    const switchWrapper = setup();
    const menu = switchWrapper.findComponent(Menu);

    menu.vm.$emit("show");
    await flushPromises();

    expect(triggerOf(switchWrapper).attributes("aria-expanded")).toBe("true");
    expect(switchWrapper.get("[data-test='language-chevron']").classes()).toContain("rotate-180");

    menu.vm.$emit("hide");
    await flushPromises();

    expect(triggerOf(switchWrapper).attributes("aria-expanded")).toBe("false");
    expect(switchWrapper.get("[data-test='language-chevron']").classes()).not.toContain(
      "rotate-180"
    );
  });

  it("lists only the supported languages", async () => {
    const switchWrapper = setup();

    await openMenu(switchWrapper);

    const rows = [...document.body.querySelectorAll("[data-test^='language-option-']")];
    expect(rows.map((row) => row.getAttribute("data-test"))).toEqual([
      "language-option-en",
      "language-option-de",
    ]);
    expect(rows[0]?.textContent).toContain("English");
    expect(rows[1]?.textContent).toContain("Deutsch");
    expect(findInBody("[role='separator']")).toBeNull();
  });

  it("marks only the active option with aria-current and a check icon", async () => {
    const switchWrapper = setup("en");

    await openMenu(switchWrapper);

    const english = findInBody("[data-test='language-option-en']");
    const german = findInBody("[data-test='language-option-de']");
    expect(english?.getAttribute("aria-current")).toBe("true");
    expect(english?.querySelector(".pi-check")).not.toBeNull();
    expect(german?.hasAttribute("aria-current")).toBe(false);
    expect(german?.querySelector(".pi-check")).toBeNull();
  });

  it("emits the picked locale and closes the menu", async () => {
    const switchWrapper = setup("en");
    await openMenu(switchWrapper);

    findInBody("[data-test='language-option-de']")?.click();
    await flushPromises();

    expect(switchWrapper.emitted("update:modelValue")).toEqual([["de"]]);
    expect(findInBody("[data-test='language-option-de']")).toBeNull();
  });

  it("closes the menu on Escape", async () => {
    const switchWrapper = setup();
    await openMenu(switchWrapper);

    findInBody("[role='menu']")?.dispatchEvent(
      new KeyboardEvent("keydown", { code: "Escape", key: "Escape", bubbles: true })
    );
    await flushPromises();

    expect(findInBody("[data-test='language-option-en']")).toBeNull();
    expect(switchWrapper.emitted("update:modelValue")).toBeUndefined();
  });
});
