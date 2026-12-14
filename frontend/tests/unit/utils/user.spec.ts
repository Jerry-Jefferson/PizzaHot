import { describe, expect, it } from "vitest";

import type { User } from "@/types/user.types";
import {
  findOrderCustomer,
  getCustomerLabel,
  getFullName,
  getInitials,
  getUserDisplayName,
} from "@/utils/user";

import { createTestI18n } from "../helpers/i18n";

const { t } = createTestI18n("en").global;
const { t: tDe } = createTestI18n("de").global;

const user = (overrides: Partial<User> = {}): User =>
  ({ id: "u1", email: "mario@x.io", name: "Mario", surname: "Rossi", ...overrides }) as User;

describe("getUserDisplayName", () => {
  it.each([
    ["the full name", { name: "Mario", surname: "Rossi" }, "Mario Rossi"],
    ["the first name only", { name: "Mario", surname: null }, "Mario"],
    ["trimmed parts", { name: "  Mario ", surname: " Rossi  " }, "Mario Rossi"],
    ["the email without a name", { name: null, surname: "  " }, "mario@x.io"],
  ])("uses %s", (_label, overrides, expected) => {
    expect(getUserDisplayName(user(overrides))).toBe(expected);
  });
});

describe("getCustomerLabel", () => {
  it("labels an order without a user as a deleted user", () => {
    expect(getCustomerLabel(null, undefined, t)).toBe("Deleted user");
  });

  it("labels a user that failed to load as unknown", () => {
    expect(getCustomerLabel("u1", null, t)).toBe("Unknown customer");
  });

  it("returns undefined while the user is still loading", () => {
    expect(getCustomerLabel("u1", undefined, t)).toBeUndefined();
  });

  it("uses the display name of a loaded user", () => {
    expect(getCustomerLabel("u1", user(), t)).toBe("Mario Rossi");
  });

  it("labels deleted and unknown users in German", () => {
    expect(getCustomerLabel(null, undefined, tDe)).toBe("Gelöschter Benutzer");
    expect(getCustomerLabel("u1", null, tDe)).toBe("Unbekannter Kunde");
  });
});

describe("getFullName", () => {
  it.each([
    ["both parts", { name: "Mario", surname: "Rossi" }, "Mario Rossi"],
    ["trimmed parts", { name: " Mario ", surname: "  " }, "Mario"],
    ["the surname only", { name: null, surname: "Rossi" }, "Rossi"],
    ["no parts", {}, ""],
  ])("joins %s", (_label, parts, expected) => {
    expect(getFullName(parts)).toBe(expected);
  });
});

describe("findOrderCustomer", () => {
  const customers = new Map<string, User | null>([
    ["u1", user()],
    ["u2", null],
  ]);

  it("returns the loaded customer of the order", () => {
    expect(findOrderCustomer(customers, { userId: "u1" })).toEqual(user());
  });

  it("returns null for a customer that failed to load", () => {
    expect(findOrderCustomer(customers, { userId: "u2" })).toBeNull();
  });

  it.each([
    ["an order without a user", null],
    ["a customer not looked up yet", "u3"],
  ])("returns undefined for %s", (_label, userId) => {
    expect(findOrderCustomer(customers, { userId })).toBeUndefined();
  });
});

describe("getInitials", () => {
  it.each([
    [{ name: "mario", surname: "rossi", email: "m@x.io" }, "MR"],
    [{ name: "Luigi", surname: null, email: "l@x.io" }, "L"],
    [{ name: null, surname: "Verdi" }, "V"],
    [{ name: "  ", surname: "", email: "anna@x.io" }, "A"],
    [{}, "?"],
  ])("returns %j → %s", (source, expected) => {
    expect(getInitials(source)).toBe(expected);
  });
});
