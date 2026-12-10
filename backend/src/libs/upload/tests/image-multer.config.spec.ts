import { describe, it, expect, jest } from "@jest/globals";
import { HttpStatus } from "@nestjs/common";
import { imageMulterOptions } from "../image-multer.config.ts";
import { ALLOWED_MIME_TYPES, IMAGE_CATEGORIES, IMAGE_POLICIES, ImageCategory } from "../index.ts";
import { ERROR_CODES } from "../../contracts/error-codes.constant.ts";
import { domainError } from "../../mocks/domain-error.mock.ts";

interface BufferingStorage {
  _handleFile(
    req: unknown,
    file: { stream: NodeJS.ReadableStream },
    cb: (error: Error | null, info?: { buffer?: Buffer; size?: number }) => void
  ): void;
}

describe("imageMulterOptions", () => {
  const options = imageMulterOptions(ImageCategory.PIZZAS);

  it.each(IMAGE_CATEGORIES)("limits the file size to the %s policy", (category) => {
    const categoryOptions = imageMulterOptions(category);

    expect(categoryOptions.limits.fileSize).toBe(IMAGE_POLICIES[category].maxFileSize);
  });

  it.each([
    ["image/jpeg", true],
    ["image/png", true],
    ["image/webp", true],
    ["text/plain", false],
    ["application/pdf", false],
    ["image/svg+xml", false],
  ])("accepts %s: %s", (mimetype, accepted) => {
    const cb = jest.fn<(error: Error | null, accept: boolean) => void>();

    options.fileFilter({}, { mimetype } as Express.Multer.File, cb);

    expect(cb).toHaveBeenCalledWith(accepted ? null : expect.anything(), accepted);
  });

  it("rejects a disallowed type with the invalid file type code and the allowed list", () => {
    const cb = jest.fn<(error: Error | null, accept: boolean) => void>();

    options.fileFilter({}, { mimetype: "text/plain" } as Express.Multer.File, cb);

    expect(cb).toHaveBeenCalledWith(
      expect.objectContaining(
        domainError(HttpStatus.BAD_REQUEST, ERROR_CODES.UPLOAD_INVALID_FILE_TYPE, {
          allowed: ALLOWED_MIME_TYPES.join(", "),
        })
      ),
      false
    );
  });

  it("keeps the upload in memory instead of writing it to disk", async () => {
    const { Readable } = await import("stream");
    const storage = options.storage as unknown as BufferingStorage;
    const stream = Readable.from([Buffer.from("abc")]);

    const info = await new Promise<{ buffer?: Buffer; size?: number }>((resolve, reject) => {
      storage._handleFile({}, { stream }, (error, result) =>
        error ? reject(error) : resolve(result ?? {})
      );
    });

    expect(info).toEqual({ buffer: Buffer.from("abc"), size: 3 });
  });
});
