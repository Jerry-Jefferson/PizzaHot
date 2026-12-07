import { describe, expect, it } from "vitest";

import { toSingleDate } from "@/utils/date";

const DATE = new Date("2024-03-15T10:00:00.000Z");

describe("toSingleDate", () => {
  it("returns a single selected date", () => {
    expect(toSingleDate(DATE)).toBe(DATE);
  });

  it.each([
    ["a range", [DATE, DATE]],
    ["a partial range", [DATE, null]],
    ["null", null],
    ["undefined", undefined],
  ])("returns null for %s", (_label, value) => {
    expect(toSingleDate(value)).toBeNull();
  });
});
