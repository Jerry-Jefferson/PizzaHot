import { describe, expect, it } from "vitest";

import { de } from "@/locales/de";
import { en } from "@/locales/en";

type MessageTree = Record<string, unknown>;

function flatten(tree: MessageTree, prefix = ""): Map<string, string> {
  const entries = new Map<string, string>();
  for (const [key, value] of Object.entries(tree)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof value === "string") {
      entries.set(path, value);
    } else {
      flatten(value as MessageTree, path).forEach((message, nested) =>
        entries.set(nested, message)
      );
    }
  }
  return entries;
}

function placeholdersOf(message: string): string[] {
  return [...message.matchAll(/\{\s*(\w+)\s*\}/g)].map((match) => match[1] ?? "").sort();
}

const english = flatten(en);
const german = flatten(de);

describe("locale messages", () => {
  it("has at least one message", () => {
    expect(english.size).toBeGreaterThan(0);
  });

  it("defines the same keys in German as in English", () => {
    expect([...german.keys()].sort()).toEqual([...english.keys()].sort());
  });

  it("has no empty messages", () => {
    const empty = [...english, ...german].filter(([, message]) => message.trim() === "");

    expect(empty).toEqual([]);
  });

  it.each([...english.keys()])("uses the same placeholders in both locales for %s", (key) => {
    expect(placeholdersOf(german.get(key) ?? "")).toEqual(placeholdersOf(english.get(key) ?? ""));
  });
});
