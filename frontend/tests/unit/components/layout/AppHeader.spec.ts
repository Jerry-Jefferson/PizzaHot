import { mount } from "@vue/test-utils";
import PrimeVue from "primevue/config";
import { describe, expect, it } from "vitest";
import { createMemoryHistory, createRouter } from "vue-router";

import AppHeader from "@/components/layout/AppHeader.vue";
import LanguageSwitch from "@/components/layout/LanguageSwitch.vue";
import { routes } from "@/router/routes";
import type { Locale } from "@/types/locale.types";
import type { UserSummary } from "@/types/user.types";
import { LOCALE_OPTIONS } from "@/utils/constants/locale.constants";
import { toMediaUrl } from "@/utils/media";

import { createTestI18n } from "../../helpers/i18n";

const USER: UserSummary = { name: "Mario", surname: "Rossi", email: "mario@x.io", image: null };

function setup(props: {
  user?: UserSummary | null;
  cartCount?: number;
  currentRouteName?: string;
  showAdminLink?: boolean;
  locale?: Locale;
}) {
  const router = createRouter({ history: createMemoryHistory(), routes });
  return mount(AppHeader, {
    props: { user: null, cartCount: 0, locale: "en", localeOptions: LOCALE_OPTIONS, ...props },
    global: { plugins: [PrimeVue, router, createTestI18n(props.locale ?? "en")] },
  });
}

const desktopNav = (wrapper: ReturnType<typeof setup>) =>
  wrapper.get("header > div nav[aria-label='Main']");

describe("AppHeader", () => {
  describe("avatar", () => {
    it("shows the user's image through the media URL helper", () => {
      const user = { ...USER, image: "uploads/users/avatar.png" };

      const avatar = setup({ user }).get("img[alt='Mario Rossi']");

      expect(avatar.attributes("src")).toBe(toMediaUrl("uploads/users/avatar.png"));
    });

    it("shows initials instead of an image when the user has none", () => {
      const wrapper = setup({ user: USER });

      expect(wrapper.find("img[alt='Mario Rossi']").exists()).toBe(false);
      expect(wrapper.get("[role='img'][aria-label='Mario Rossi']").text()).toBe("MR");
    });

    it("shows the avatar as a plain image, not a link", () => {
      const wrapper = setup({ user: USER });

      expect(wrapper.find("a[href*='avatar=edit']").exists()).toBe(false);
    });
  });

  it.each([
    ["menu", "Menu"],
    ["pizza-details", "Menu"],
    ["my-order-details", "Orders"],
    ["profile", "Profile"],
  ])("highlights the nav item for %s", (currentRouteName, label) => {
    const active = desktopNav(setup({ currentRouteName })).get("[aria-current='page']");

    expect(active.text()).toBe(label);
    expect(active.classes()).toEqual(
      expect.arrayContaining(["bg-primary/10", "text-primary-hover"])
    );
  });

  it("highlights nothing on an unrelated route", () => {
    expect(
      desktopNav(setup({ currentRouteName: "cart" }))
        .find("[aria-current]")
        .exists()
    ).toBe(false);
  });

  describe("cart button", () => {
    it("is a ghost button without a bubble when empty", () => {
      const cart = setup({ cartCount: 0, currentRouteName: "menu" }).get(
        "[data-test='cart-button']"
      );

      expect(cart.attributes("data-highlighted")).toBe("false");
      expect(cart.find("[data-test='cart-count']").exists()).toBe(false);
    });

    it("is filled with a light bubble when it has items", () => {
      const cart = setup({ cartCount: 3 }).get("[data-test='cart-button']");

      expect(cart.attributes("data-highlighted")).toBe("true");
      expect(cart.classes()).toContain("bg-primary");
      expect(cart.get("[data-test='cart-count']").text()).toBe("3");
      expect(cart.get("[data-test='cart-count']").classes()).toContain("bg-primary-foreground/20");
    });

    it.each(["cart", "checkout"])(
      "is filled on the %s route even when empty",
      (currentRouteName) => {
        const cart = setup({ cartCount: 0, currentRouteName }).get("[data-test='cart-button']");

        expect(cart.attributes("data-highlighted")).toBe("true");
        expect(cart.find("[data-test='cart-count']").exists()).toBe(false);
      }
    );

    it.each([
      [0, "Cart, empty"],
      [1, "Cart, 1 item"],
      [2, "Cart, 2 items"],
    ])("announces %i items as %s", (cartCount, label) => {
      expect(setup({ cartCount }).get("[data-test='cart-button']").attributes("aria-label")).toBe(
        label
      );
    });
  });

  it("shows a sign-in link for guests", () => {
    const wrapper = setup({ user: null });

    expect(wrapper.find("[aria-label='Sign out']").exists()).toBe(false);
    expect(wrapper.text()).toContain("Sign in");
  });

  it("shows the avatar initials and emits signOut for a signed-in user", async () => {
    const wrapper = setup({ user: USER });

    expect(wrapper.text()).toContain("MR");
    await wrapper.get("[aria-label='Sign out']").trigger("click");

    expect(wrapper.emitted("signOut")).toHaveLength(1);
  });

  it("links to the admin panel only when asked", () => {
    expect(setup({ user: USER }).find("[data-test='admin-panel-link']").exists()).toBe(false);

    const link = setup({ user: USER, showAdminLink: true }).get("[data-test='admin-panel-link']");
    expect(link.attributes("href")).toBe("/admin");
    expect(link.text()).toBe("Admin panel");
  });

  it("shows the language switch first in the right cluster", () => {
    const wrapper = setup({ user: USER, locale: "de" });

    const cluster = wrapper.get("header > div > div.ml-auto");
    expect(cluster.element.firstElementChild?.getAttribute("data-test")).toBe("language-switch");
    expect(wrapper.get("[data-test='language-code']").text()).toBe("DE");
  });

  it("forwards a language change as update:locale", () => {
    const wrapper = setup({});

    wrapper.findComponent(LanguageSwitch).vm.$emit("update:modelValue", "de");

    expect(wrapper.emitted("update:locale")).toEqual([["de"]]);
  });

  describe("in German", () => {
    it("translates the navigation and the cart", () => {
      const wrapper = setup({ locale: "de", cartCount: 2 });

      const nav = wrapper.get("header > div nav[aria-label='Hauptnavigation']");

      expect(nav.findAll("a").map((link) => link.text())).toEqual([
        "Speisekarte",
        "Bestellungen",
        "Profil",
      ]);
      expect(wrapper.get("[data-test='cart-button']").attributes("aria-label")).toBe(
        "Warenkorb, 2 Artikel"
      );
      expect(wrapper.text()).toContain("Anmelden");
    });
  });
});
