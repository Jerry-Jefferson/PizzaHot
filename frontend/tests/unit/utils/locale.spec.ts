import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { LOCALE_STORAGE_KEY } from "@/utils/constants/locale.constants";
import { isLocale, readStoredLocale, writeStoredLocale } from "@/utils/locale";

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("isLocale", () => {
  it.each(["en", "de"])("accepts %s", (value) => {
    expect(isLocale(value)).toBe(true);
  });

  it.each([["it"], [""], ["EN"], [null], [undefined], [1]])("rejects %s", (value) => {
    expect(isLocale(value)).toBe(false);
  });
});

describe("readStoredLocale", () => {
  it("returns the stored locale", () => {
    localStorage.setItem(LOCALE_STORAGE_KEY, "de");

    expect(readStoredLocale()).toBe("de");
  });

  it("falls back to English when nothing is stored", () => {
    expect(readStoredLocale()).toBe("en");
  });

  it("falls back to English for an unsupported value", () => {
    localStorage.setItem(LOCALE_STORAGE_KEY, "it");

    expect(readStoredLocale()).toBe("en");
  });

  it("falls back to English and logs when storage is blocked", () => {
    const error = new Error("blocked");
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw error;
    });
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);

    expect(readStoredLocale()).toBe("en");
    expect(consoleError).toHaveBeenCalledWith("[Locale read]", error);
  });
});

describe("writeStoredLocale", () => {
  it("stores the locale", () => {
    writeStoredLocale("de");

    expect(localStorage.getItem(LOCALE_STORAGE_KEY)).toBe("de");
  });

  it("logs instead of throwing when storage is blocked", () => {
    const error = new Error("quota");
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw error;
    });
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);

    expect(() => {
      writeStoredLocale("de");
    }).not.toThrow();
    expect(consoleError).toHaveBeenCalledWith("[Locale write]", error);
  });
});
