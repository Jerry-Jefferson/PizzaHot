import type { RouteLocationNormalized } from "vue-router";

import type { Locale } from "@/types/locale.types";
import { Role } from "@/types/user.types";

import type { AppI18n } from "./index";

export type MessageBundle = "core" | "account" | "admin";

type MessageTree = Record<string, unknown>;
type MessageLoader = () => Promise<MessageTree>;
type MessageTarget = Pick<AppI18n["global"], "getLocaleMessage" | "mergeLocaleMessage">;

const LOADERS: Record<MessageBundle, Partial<Record<Locale, MessageLoader>>> = {
  core: {
    de: () => import("@/locales/de").then((module) => module.de),
  },
  account: {
    en: () => import("@/locales/en/account").then((module) => module.en),
    de: () => import("@/locales/de/account").then((module) => module.de),
  },
  admin: {
    en: () => import("@/locales/en/admin").then((module) => module.en),
    de: () => import("@/locales/de/admin").then((module) => module.de),
  },
};

const MARKER_KEYS: Record<MessageBundle, string> = {
  core: "common",
  account: "checkout",
  admin: "admin",
};

function isLoaded(i18n: MessageTarget, locale: Locale, bundle: MessageBundle): boolean {
  return MARKER_KEYS[bundle] in i18n.getLocaleMessage(locale);
}

async function loadBundle(i18n: MessageTarget, locale: Locale, bundle: MessageBundle): Promise<void> {
  const load = LOADERS[bundle][locale];
  if (!load || isLoaded(i18n, locale, bundle)) {
    return;
  }
  const messages = await load();
  i18n.mergeLocaleMessage(locale, messages);
}

export async function loadMessages(
  i18n: MessageTarget,
  locale: Locale,
  bundles: readonly MessageBundle[]
): Promise<void> {
  await Promise.all(bundles.map((bundle) => loadBundle(i18n, locale, bundle)));
}

export function bundlesFor(route: Pick<RouteLocationNormalized, "meta">): MessageBundle[] {
  const bundles: MessageBundle[] = ["core"];
  if (route.meta.requiresAuth) {
    bundles.push("account");
  }
  if (route.meta.role === Role.ADMIN) {
    bundles.push("admin");
  }
  return bundles;
}
