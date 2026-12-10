import { describe, it, expect } from "@jest/globals";
import { HttpStatus } from "@nestjs/common";
import { ImageValidationPipe, detectImageMimeType } from "../image-validation.pipe.ts";
import { ALLOWED_EXTENSIONS, ALLOWED_MIME_TYPES } from "../upload.constant.ts";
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

const BYTES_BY_EXTENSION: Record<string, { buffer: Buffer; mimetype: string }> = {
  ".jpg": { buffer: JPEG_BYTES, mimetype: "image/jpeg" },
  ".jpeg": { buffer: JPEG_BYTES, mimetype: "image/jpeg" },
  ".png": { buffer: PNG_BYTES, mimetype: "image/png" },
  ".webp": { buffer: WEBP_BYTES, mimetype: "image/webp" },
};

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

describe("detectImageMimeType", () => {
  it.each([
    ["image/jpeg", JPEG_BYTES],
    ["image/png", PNG_BYTES],
    ["image/webp", WEBP_BYTES],
  ])("detects %s from its signature", (mimetype, buffer) => {
    expect(detectImageMimeType(buffer)).toBe(mimetype);
  });

  it.each([
    ["plain text", TEXT_BYTES],
    ["an empty buffer", Buffer.alloc(0)],
    ["a RIFF file that is not WebP", Buffer.from("RIFF\u0000\u0000\u0000\u0000WAVEfmt ")],
  ])("returns null for %s", (_label, buffer) => {
    expect(detectImageMimeType(buffer)).toBeNull();
  });

  it("returns null when there is no buffer", () => {
    expect(detectImageMimeType(undefined)).toBeNull();
  });
});

describe("ImageValidationPipe", () => {
  const pipe = new ImageValidationPipe();

  describe("transform", () => {
    it.each(ALLOWED_EXTENSIONS)("accepts a real image with the %s extension", (extension) => {
      const file = upload({ originalname: `photo${extension}`, ...BYTES_BY_EXTENSION[extension] });

      const result = pipe.transform(file);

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

    it.each(["photo", "disguised.txt"])(
      "throws UPLOAD_INVALID_FILE_TYPE with the allowed extensions for %s",
      (originalname) => {
        expect(() => pipe.transform(upload({ originalname }))).toThrow(
          invalidTypeError(ALLOWED_EXTENSIONS)
        );
      }
    );

    it("throws UPLOAD_INVALID_FILE_TYPE when a text file is renamed to .png", () => {
      const file = upload({ buffer: TEXT_BYTES });

      expect(() => pipe.transform(file)).toThrow(invalidTypeError(ALLOWED_MIME_TYPES));
    });

    it("throws UPLOAD_INVALID_FILE_TYPE when a PNG is declared as JPEG", () => {
      const file = upload({ originalname: "photo.jpg", mimetype: "image/jpeg" });

      expect(() => pipe.transform(file)).toThrow(/does not match its declared type 'image\/jpeg'/);
    });
  });
});
