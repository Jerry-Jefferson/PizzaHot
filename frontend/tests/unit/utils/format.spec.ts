import { describe, expect, it } from "vitest";

import {
  formatDate,
  formatDateTime,
  formatDocumentTitle,
  formatLongDate,
  formatMonthYear,
  formatOrderDateTime,
  formatPercent,
  formatPrice,
  formatWholePrice,
  getCurrencyAffix,
  getPercentAffix,
  shortId,
  toIntlLocale,
  toSingleDate,
} from "@/utils/format";

const NBSP = " ";

describe("formatPrice", () => {
  it.each([
    [9.99, "$9.99"],
    [12, "$12.00"],
    [1234.5, "$1,234.50"],
    [0, "$0.00"],
    ["13.9", "$13.90"],
  ])("formats %j as %s in English", (value, expected) => {
    expect(formatPrice(value, "en")).toBe(expected);
  });

  it.each([
    [9.99, `9,99${NBSP}$`],
    [1234.5, `1.234,50${NBSP}$`],
    ["13.9", `13,90${NBSP}$`],
  ])("formats %j as %s in German, keeping US dollars", (value, expected) => {
    expect(formatPrice(value, "de")).toBe(expected);
  });
});

describe("formatWholePrice", () => {
  it.each([
    [10, "$10"],
    [12.5, "$12.5"],
    [1500, "$1,500"],
  ])("formats %j as %s in English", (value, expected) => {
    expect(formatWholePrice(value, "en")).toBe(expected);
  });

  it.each([
    [12.5, `12,5${NBSP}$`],
    [1500, `1.500${NBSP}$`],
  ])("formats %j as %s in German", (value, expected) => {
    expect(formatWholePrice(value, "de")).toBe(expected);
  });
});

describe("formatMonthYear", () => {
  it.each([
    ["en", "Mar 2024"],
    ["de", "März 2024"],
  ] as const)("formats a date as short month and year in %s", (locale, expected) => {
    expect(formatMonthYear(new Date(2024, 2, 15), locale)).toBe(expected);
  });
});

describe("formatDate", () => {
  it.each([
    ["en", "Nov 11, 2026"],
    ["de", "11. Nov. 2026"],
  ] as const)("formats a date as a short month, day and year in %s", (locale, expected) => {
    expect(formatDate(new Date(2026, 10, 11, 15, 5), locale)).toBe(expected);
  });

  it("accepts an ISO string", () => {
    expect(formatDate(new Date(2026, 0, 2).toISOString(), "en")).toBe("Jan 2, 2026");
  });
});

describe("formatDateTime", () => {
  it.each([
    ["en", "Nov 11, 2026, 3:05 PM"],
    ["de", "11. Nov. 2026, 15:05"],
  ] as const)("adds the time in %s", (locale, expected) => {
    expect(formatDateTime(new Date(2026, 10, 11, 15, 5), locale)).toBe(expected);
  });
});

describe("formatOrderDateTime", () => {
  it.each([
    ["en", "Sat, Sep 20, 2025 · 06:32 PM"],
    ["de", "Sa., 20. Sept. 2025 · 18:32"],
  ] as const)("shows the weekday and a zero-padded time in %s", (locale, expected) => {
    expect(formatOrderDateTime(new Date(2025, 8, 20, 18, 32), locale)).toBe(expected);
  });
});

describe("formatLongDate", () => {
  it.each([
    ["en", "Saturday, September 20, 2025"],
    ["de", "Samstag, 20. September 2025"],
  ] as const)("spells out the weekday and month in %s", (locale, expected) => {
    expect(formatLongDate(new Date(2025, 8, 20, 18, 32), locale)).toBe(expected);
  });
});

describe("formatPercent", () => {
  it.each([
    ["en", "20%"],
    ["de", `20${NBSP}%`],
  ] as const)("formats a whole percentage in %s", (locale, expected) => {
    expect(formatPercent(20, locale)).toBe(expected);
  });
});

describe("getCurrencyAffix", () => {
  it.each([
    ["en", { prefix: "$", suffix: "" }],
    ["de", { prefix: "", suffix: `${NBSP}$` }],
  ] as const)("places the dollar sign for %s", (locale, expected) => {
    expect(getCurrencyAffix(locale)).toEqual(expected);
  });
});

describe("getPercentAffix", () => {
  it.each([
    ["en", { prefix: "", suffix: "%" }],
    ["de", { prefix: "", suffix: `${NBSP}%` }],
  ] as const)("places the percent sign for %s", (locale, expected) => {
    expect(getPercentAffix(locale)).toEqual(expected);
  });
});

describe("toIntlLocale", () => {
  it.each([
    ["en", "en-US"],
    ["de", "de-DE"],
  ] as const)("maps %s to %s", (locale, expected) => {
    expect(toIntlLocale(locale)).toBe(expected);
  });
});

describe("shortId", () => {
  it("returns # and the first 8 characters", () => {
    expect(shortId("3f2a9c1e-7b4d-4e8a-9c2f-1a2b3c4d5e6f")).toBe("#3f2a9c1e");
  });
});

describe("formatDocumentTitle", () => {
  it.each([
    ["Checkout", "Checkout · Pizzeria"],
    ["  Margherita ", "Margherita · Pizzeria"],
    ["", "Pizzeria"],
    [undefined, "Pizzeria"],
    [null, "Pizzeria"],
  ])("formats %j as %j", (title, expected) => {
    expect(formatDocumentTitle(title)).toBe(expected);
  });
});

describe("toSingleDate", () => {
  const date = new Date("2024-03-15T10:00:00.000Z");

  it("returns a single selected date", () => {
    expect(toSingleDate(date)).toBe(date);
  });

  it.each([
    ["a range", [date, date]],
    ["a partial range", [date, null]],
    ["null", null],
    ["undefined", undefined],
  ])("returns null for %s", (_label, value) => {
    expect(toSingleDate(value)).toBeNull();
  });
});
