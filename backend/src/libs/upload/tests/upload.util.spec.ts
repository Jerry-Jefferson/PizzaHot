import { describe, it, expect } from "@jest/globals";
import {
  allowedExtensionsFor,
  contentDispositionFor,
  createFileKey,
  detectMimeType,
  isFileCategory,
  isMimeType,
  isValidFileKey,
  mimeTypeForExtension,
  riffWithFormat,
  startsWithBytes,
  toFileKey,
  toUrlPath,
} from "../upload.util.ts";
import { FILE_CATEGORIES, FileCategory } from "../upload.constant.ts";

const JPEG_BYTES = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
const PNG_BYTES = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
const WEBP_BYTES = Buffer.concat([
  Buffer.from("RIFF"),
  Buffer.from([0x24, 0x00, 0x00, 0x00]),
  Buffer.from("WEBPVP8 "),
]);

const ID = "0b6f1c2e-3d4a-4b5c-8d9e-0f1a2b3c4d5e";
const KEY = `pizzas/${ID}.png`;

describe("upload.util", () => {
  describe("startsWithBytes", () => {
    const matchesPng = startsWithBytes(0x89, 0x50, 0x4e, 0x47);

    it("matches bytes that begin with the signature", () => {
      expect(matchesPng(PNG_BYTES)).toBe(true);
    });

    it.each([
      ["different leading bytes", JPEG_BYTES],
      ["fewer bytes than the signature", PNG_BYTES.subarray(0, 3)],
    ])("rejects %s", (_label, bytes) => {
      expect(matchesPng(bytes)).toBe(false);
    });
  });

  describe("riffWithFormat", () => {
    const matchesWebp = riffWithFormat("WEBP");

    it("matches a RIFF container of the given format", () => {
      expect(matchesWebp(WEBP_BYTES)).toBe(true);
    });

    it.each([
      ["another RIFF format", Buffer.from("RIFF\u0000\u0000\u0000\u0000WAVEfmt ")],
      ["a non-RIFF file", PNG_BYTES],
    ])("rejects %s", (_label, bytes) => {
      expect(matchesWebp(bytes)).toBe(false);
    });
  });

  describe("detectMimeType", () => {
    it.each([
      ["image/jpeg", JPEG_BYTES],
      ["image/png", PNG_BYTES],
      ["image/webp", WEBP_BYTES],
    ])("detects %s from its signature", (mimeType, bytes) => {
      expect(detectMimeType(bytes)).toBe(mimeType);
    });

    it.each([
      ["plain text", Buffer.from("just some text")],
      ["an empty buffer", Buffer.alloc(0)],
      ["a cut-off PNG signature", PNG_BYTES.subarray(0, 4)],
      ["a RIFF file that is not WebP", Buffer.from("RIFF\u0000\u0000\u0000\u0000WAVEfmt ")],
      ["a PDF, which is not registered", Buffer.from("%PDF-1.7")],
    ])("returns null for %s", (_label, bytes) => {
      expect(detectMimeType(bytes)).toBeNull();
    });

    it("returns null when there are no bytes", () => {
      expect(detectMimeType(undefined)).toBeNull();
    });
  });

  describe("isMimeType", () => {
    it.each([
      ["image/png", true],
      ["application/pdf", false],
      ["constructor", false],
    ])("reports %s as registered: %s", (value, registered) => {
      expect(isMimeType(value)).toBe(registered);
    });
  });

  describe("mimeTypeForExtension", () => {
    it.each([
      [".jpg", "image/jpeg"],
      [".jpeg", "image/jpeg"],
      [".png", "image/png"],
      [".webp", "image/webp"],
      [".pdf", null],
      ["", null],
    ])("maps %s to %s", (extension, mimeType) => {
      expect(mimeTypeForExtension(extension)).toBe(mimeType);
    });
  });

  describe("allowedExtensionsFor", () => {
    it.each(FILE_CATEGORIES)("lists every extension of the %s category's types", (category) => {
      expect(allowedExtensionsFor(category)).toEqual([".jpg", ".jpeg", ".png", ".webp"]);
    });

    it("does not allow extensions of unregistered types", () => {
      expect(allowedExtensionsFor(FileCategory.PIZZAS)).not.toContain(".pdf");
    });
  });

  describe("contentDispositionFor", () => {
    it("serves a registered inline type inline", () => {
      expect(contentDispositionFor("image/png", "a.png")).toBe("inline");
    });

    it.each(["text/html", "image/svg+xml", "application/octet-stream", "constructor"])(
      "serves %s as an attachment with the file name",
      (contentType) => {
        expect(contentDispositionFor(contentType, "a.bin")).toBe('attachment; filename="a.bin"');
      }
    );
  });

  describe("isFileCategory", () => {
    it.each([
      ["pizzas", true],
      ["users", true],
      ["orders", false],
      ["constructor", false],
      ["", false],
    ])("reports %s as a category: %s", (value, isCategory) => {
      expect(isFileCategory(value)).toBe(isCategory);
    });
  });

  describe("createFileKey", () => {
    it.each(FILE_CATEGORIES)("puts a uuid named file in the %s folder", (category) => {
      const key = createFileKey(category, "photo.png");

      expect(key).toMatch(new RegExp(`^${category}/[0-9a-f-]{36}\\.png$`));
    });

    it("keeps only the lowercased extension of the original name", () => {
      const key = createFileKey(FileCategory.USERS, "../My Holiday Photo.JPEG");

      expect(key).toMatch(/^users\/[0-9a-f-]{36}\.jpeg$/);
    });

    it("gives every upload a new key", () => {
      const first = createFileKey(FileCategory.PIZZAS, "a.png");

      const second = createFileKey(FileCategory.PIZZAS, "a.png");

      expect(second).not.toBe(first);
    });
  });

  describe("isValidFileKey", () => {
    it.each([`pizzas/${ID}.png`, `pizzas/${ID}.jpg`, `pizzas/${ID}.jpeg`, `users/${ID}.webp`])(
      "accepts %s",
      (key) => {
        expect(isValidFileKey(key)).toBe(true);
      }
    );

    it.each([
      ["an unknown category", `orders/${ID}.png`],
      ["an extension the category does not allow", `pizzas/${ID}.pdf`],
      ["an upper-case extension", `pizzas/${ID}.PNG`],
      ["no extension", `pizzas/${ID}`],
      ["a name that is not a uuid", "pizzas/margherita.png"],
      ["a nested folder", `pizzas/nested/${ID}.png`],
      ["path traversal", "../.env"],
      ["encoded traversal", "pizzas/%2e%2e%2fx.png"],
      ["a leading slash", `/pizzas/${ID}.png`],
      ["the uploads prefix", `/uploads/pizzas/${ID}.png`],
      ["an empty key", ""],
    ])("rejects %s", (_label, key) => {
      expect(isValidFileKey(key)).toBe(false);
    });
  });

  describe("toFileKey", () => {
    it("strips the uploads prefix from a stored path", () => {
      expect(toFileKey(`/uploads/${KEY}`)).toBe(KEY);
    });

    it("accepts a bare key", () => {
      expect(toFileKey(KEY)).toBe(KEY);
    });

    it.each(["/uploads/../.env", `/pizzas/${ID}.png`, `/uploads/orders/${ID}.png`])(
      "returns null for the invalid path %s",
      (path) => {
        expect(toFileKey(path)).toBeNull();
      }
    );
  });

  describe("toUrlPath", () => {
    it("builds the path stored in the database and served by the gateway", () => {
      expect(toUrlPath(KEY)).toBe(`/uploads/${KEY}`);
    });
  });
});
