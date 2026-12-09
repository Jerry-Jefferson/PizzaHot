import { describe, expect, it, vi } from "vitest";
import type { RouteMeta } from "vue-router";

import { createAppI18n } from "@/i18n";
import { bundlesFor, loadMessages, type MessageBundle } from "@/i18n/load-messages";
import { Role } from "@/types/user.types";

function keysOf(i18n: ReturnType<typeof createAppI18n>, locale: "en" | "de"): string[] {
  return Object.keys(i18n.global.getLocaleMessage(locale));
}

describe("loadMessages", () => {
  it("loads the German core messages", async () => {
    const i18n = createAppI18n("de");

    await loadMessages(i18n.global, "de", ["core"]);

    expect(i18n.global.t("common.language")).toBe("Sprache");
    expect(keysOf(i18n, "de")).not.toContain("checkout");
  });

  it.each(["en", "de"] as const)("loads the account and admin messages in %s", async (locale) => {
    const i18n = createAppI18n(locale);

    await loadMessages(i18n.global, locale, ["account", "admin"]);

    expect(keysOf(i18n, locale)).toEqual(expect.arrayContaining(["checkout", "orders", "profile", "admin"]));
  });

  it("does not merge a bundle again once it is loaded", async () => {
    const i18n = createAppI18n("de");
    await loadMessages(i18n.global, "de", ["admin"]);
    const merge = vi.spyOn(i18n.global, "mergeLocaleMessage");

    await loadMessages(i18n.global, "de", ["admin"]);

    expect(merge).not.toHaveBeenCalled();
  });

  it("leaves the English core alone, since it is always present", async () => {
    const i18n = createAppI18n("en");
    const merge = vi.spyOn(i18n.global, "mergeLocaleMessage");

    await loadMessages(i18n.global, "en", ["core"]);

    expect(merge).not.toHaveBeenCalled();
  });

  it("rejects when a bundle fails to load", async () => {
    const i18n = createAppI18n("de");
    const failure = new Error("chunk failed");
    vi.spyOn(i18n.global, "getLocaleMessage").mockImplementation(() => {
      throw failure;
    });

    await expect(loadMessages(i18n.global, "de", ["core"])).rejects.toBe(failure);
  });
});

describe("bundlesFor", () => {
  it.each([
    [{ layout: "auth" }, ["core"]],
    [{ layout: "customer", requiresAuth: true }, ["core", "account"]],
    [{ layout: "admin", requiresAuth: true, role: Role.ADMIN }, ["core", "account", "admin"]],
  ] satisfies [RouteMeta, MessageBundle[]][])("returns the bundles a route with %o needs", (meta, expected) => {
    expect(bundlesFor({ meta })).toEqual(expected);
  });
});
