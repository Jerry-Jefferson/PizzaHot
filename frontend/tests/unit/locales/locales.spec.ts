import { describe, expect, it } from "vitest";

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

const rawMessages = import.meta.glob<string>("/src/locales/*/*.json", {
  query: "?raw",
  import: "default",
  eager: true,
});

function messagesOf(locale: string): Map<string, string> {
  const tree = Object.entries(rawMessages)
    .filter(([file]) => file.startsWith(`/src/locales/${locale}/`))
    .reduce<MessageTree>(
      (merged, [, source]) => ({ ...merged, ...(JSON.parse(source) as MessageTree) }),
      {}
    );
  return flatten(tree);
}

const english = messagesOf("en");
const german = messagesOf("de");

const BACKEND_CODE_NAMESPACES = ["errors.api.", "validation."];

const sources = Object.entries(
  import.meta.glob<string>(["/src/**/*.{ts,vue}", "!/src/locales/**"], {
    query: "?raw",
    import: "default",
    eager: true,
  })
);

function isReferenced(key: string): boolean {
  return sources.some(([, source]) => source.includes(`"${key}"`) || source.includes(`'${key}'`));
}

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

  it("uses every message outside the namespaces resolved from backend codes", () => {
    const unused = [...english.keys()].filter(
      (key) =>
        !BACKEND_CODE_NAMESPACES.some((namespace) => key.startsWith(namespace)) &&
        !isReferenced(key)
    );

    expect(unused).toEqual([]);
  });

  it.each([...english.keys()])("uses the same placeholders in both locales for %s", (key) => {
    expect(placeholdersOf(german.get(key) ?? "")).toEqual(placeholdersOf(english.get(key) ?? ""));
  });
});
