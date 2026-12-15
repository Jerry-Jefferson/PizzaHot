import { beforeEach, describe, expect, it } from "vitest";

import { createAppI18n } from "@/i18n";
import { LOCALE_STORAGE_KEY } from "@/utils/constants/locale.constants";

import { createTestI18n } from "../helpers/i18n";

beforeEach(() => {
  localStorage.clear();
});

describe("createAppI18n", () => {
  it("starts in English when nothing is stored", () => {
    expect(createAppI18n().global.locale.value).toBe("en");
  });

  it("starts in the stored locale", () => {
    localStorage.setItem(LOCALE_STORAGE_KEY, "de");

    expect(createAppI18n().global.locale.value).toBe("de");
  });

  it("includes only the English core messages", () => {
    const i18n = createAppI18n("en").global;

    expect(Object.keys(i18n.getLocaleMessage("en"))).toContain("common");
    expect(Object.keys(i18n.getLocaleMessage("en"))).not.toContain("checkout");
    expect(Object.keys(i18n.getLocaleMessage("en"))).not.toContain("admin");
    expect(i18n.getLocaleMessage("de")).toEqual({});
  });

  it("falls back to English while German is not loaded", () => {
    expect(createAppI18n("de").global.t("common.language")).toBe("Language");
  });
});

describe("messages", () => {
  it.each([
    ["en", "Language"],
    ["de", "Sprache"],
  ] as const)("translates messages in %s", (locale, expected) => {
    expect(createTestI18n(locale).global.t("common.language")).toBe(expected);
  });

  it.each([
    ["en", 0, "0 orders"],
    ["en", 1, "1 order"],
    ["en", 5, "5 orders"],
    ["de", 0, "0 Bestellungen"],
    ["de", 1, "1 Bestellung"],
    ["de", 5, "5 Bestellungen"],
  ] as const)("picks the %s plural form for %i", (locale, count, expected) => {
    expect(createTestI18n(locale).global.t("common.count.orders", count)).toBe(expected);
  });

  it("combines a count with named parameters", () => {
    const { t } = createAppI18n("en").global;

    expect(t("menu.resultsFor", { query: "pepperoni" }, 1)).toBe("1 result for “pepperoni”");
    expect(t("menu.resultsFor", { query: "pepperoni" }, 3)).toBe("3 results for “pepperoni”");
  });

  it("has a separate form for zero when the message defines one", () => {
    const { t } = createAppI18n("en").global;

    expect([0, 1, 2].map((count) => t("nav.cartStatus", count))).toEqual([
      "Cart, empty",
      "Cart, 1 item",
      "Cart, 2 items",
    ]);
  });
});
