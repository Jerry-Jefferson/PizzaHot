import { describe, it, expect } from "@jest/globals";
import { HttpStatus } from "@nestjs/common";
import { FileValidationPipe } from "../file-validation.pipe.ts";
import { allowedExtensionsFor } from "../upload.util.ts";
import { FILE_CATEGORIES, FileCategory, IMAGE_FILE_POLICY } from "../upload.constant.ts";
import { ERROR_CODES } from "../../contracts/error-codes.constant.ts";
import { domainError } from "../../mocks/domain-error.mock.ts";

const JPEG_BYTES = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
const PNG_BYTES = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
const WEBP_BYTES = Buffer.concat([
  Buffer.from("RIFF"),
  Buffer.from([0x24, 0x00, 0x00, 0x00]),
  Buffer.from("WEBPVP8 "),
]);
const TEXT_BYTES = Buffer.from("just some text");

const REAL_FILES: [string, string, Buffer][] = [
  ["photo.jpg", "image/jpeg", JPEG_BYTES],
  ["photo.jpeg", "image/jpeg", JPEG_BYTES],
  ["photo.png", "image/png", PNG_BYTES],
  ["photo.webp", "image/webp", WEBP_BYTES],
];

const upload = (overrides: Partial<Express.Multer.File> = {}): Express.Multer.File =>
  ({
    originalname: "photo.png",
    mimetype: "image/png",
    buffer: PNG_BYTES,
    ...overrides,
  }) as Express.Multer.File;

const invalidTypeError = (allowed: readonly string[]) =>
  expect.objectContaining(
    domainError(HttpStatus.BAD_REQUEST, ERROR_CODES.UPLOAD_INVALID_FILE_TYPE, {
      allowed: allowed.join(", "),
    })
  );

describe("FileValidationPipe", () => {
  const pipe = new FileValidationPipe(FileCategory.PIZZAS);

  describe("transform", () => {
    it.each(REAL_FILES)("accepts %s declared as %s", (originalname, mimetype, buffer) => {
      const file = upload({ originalname, mimetype, buffer });

      const result = pipe.transform(file);

      expect(result).toBe(file);
    });

    it.each(FILE_CATEGORIES)("accepts a real image in the %s category", (category) => {
      const file = upload();

      const result = new FileValidationPipe(category).transform(file);

      expect(result).toBe(file);
    });

    it("accepts an extension written in capitals", () => {
      const file = upload({ originalname: "PHOTO.PNG" });

      const result = pipe.transform(file);

      expect(result).toBe(file);
    });

    it("throws UPLOAD_FILE_REQUIRED when no file was sent", () => {
      expect(() => pipe.transform(undefined)).toThrow(
        expect.objectContaining(
          domainError(HttpStatus.BAD_REQUEST, ERROR_CODES.UPLOAD_FILE_REQUIRED)
        )
      );
    });

    it("names the disallowed extension in the message", () => {
      expect(() => pipe.transform(upload({ originalname: "script.exe" }))).toThrow(
        /Invalid file extension '\.exe'/
      );
    });

    it.each(["photo", "disguised.txt", "menu.pdf"])(
      "throws UPLOAD_INVALID_FILE_TYPE with the category's extensions for %s",
      (originalname) => {
        expect(() => pipe.transform(upload({ originalname }))).toThrow(
          invalidTypeError(allowedExtensionsFor(FileCategory.PIZZAS))
        );
      }
    );

    it("throws UPLOAD_INVALID_FILE_TYPE when a text file is renamed to .png", () => {
      const file = upload({ buffer: TEXT_BYTES });

      expect(() => pipe.transform(file)).toThrow(invalidTypeError(IMAGE_FILE_POLICY.mimeTypes));
    });

    it("throws UPLOAD_INVALID_FILE_TYPE when a PNG is declared as JPEG", () => {
      const file = upload({ originalname: "photo.jpg", mimetype: "image/jpeg" });

      expect(() => pipe.transform(file)).toThrow(/does not match its declared type 'image\/jpeg'/);
    });

    it("throws UPLOAD_INVALID_FILE_TYPE when the extension belongs to another declared type", () => {
      const file = upload({
        originalname: "photo.png",
        mimetype: "image/jpeg",
        buffer: JPEG_BYTES,
      });

      expect(() => pipe.transform(file)).toThrow(invalidTypeError(IMAGE_FILE_POLICY.mimeTypes));
    });

    it.each(["text/plain", "image/svg+xml"])(
      "throws UPLOAD_INVALID_FILE_TYPE when the declared type %s is not allowed",
      (mimetype) => {
        const file = upload({ mimetype });

        expect(() => pipe.transform(file)).toThrow(invalidTypeError(IMAGE_FILE_POLICY.mimeTypes));
      }
    );

    it("throws UPLOAD_INVALID_FILE_TYPE when the upload has no content", () => {
      const file = upload({ buffer: undefined });

      expect(() => pipe.transform(file)).toThrow(invalidTypeError(IMAGE_FILE_POLICY.mimeTypes));
    });
  });
});
