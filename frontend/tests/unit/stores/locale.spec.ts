import { createPinia, setActivePinia } from "pinia";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { resetAllStores } from "@/stores/helpers/reset-stores";
import { useLocaleStore } from "@/stores/locale";
import { LOCALE_OPTIONS, LOCALE_STORAGE_KEY } from "@/utils/constants/locale.constants";

beforeEach(() => {
  localStorage.clear();
  setActivePinia(createPinia());
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("useLocaleStore", () => {
  it("defaults to English", () => {
    expect(useLocaleStore().locale).toBe("en");
  });

  it("starts from the stored locale", () => {
    localStorage.setItem(LOCALE_STORAGE_KEY, "de");

    expect(useLocaleStore().locale).toBe("de");
  });

  it("exposes the supported languages", () => {
    expect(useLocaleStore().options).toEqual(LOCALE_OPTIONS);
  });

  it("updates and persists a new locale", () => {
    const store = useLocaleStore();

    store.setLocale("de");

    expect(store.locale).toBe("de");
    expect(localStorage.getItem(LOCALE_STORAGE_KEY)).toBe("de");
  });

  it("does not write again when the locale is unchanged", () => {
    const store = useLocaleStore();
    const setItem = vi.spyOn(Storage.prototype, "setItem");

    store.setLocale("en");

    expect(setItem).not.toHaveBeenCalled();
  });

  it("keeps the locale when user stores are reset", () => {
    const store = useLocaleStore();
    store.setLocale("de");

    resetAllStores();

    expect(store.locale).toBe("de");
  });
});
