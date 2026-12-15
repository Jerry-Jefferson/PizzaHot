import { describe, it, expect, jest } from "@jest/globals";
import { HttpStatus } from "@nestjs/common";
import { Readable } from "stream";
import { fileMulterOptions } from "../file-multer.config.ts";
import { FILE_CATEGORIES, FILE_POLICIES, FileCategory, IMAGE_FILE_POLICY } from "../index.ts";
import { ERROR_CODES } from "../../contracts/error-codes.constant.ts";
import { domainError } from "../../mocks/domain-error.mock.ts";

interface BufferingStorage {
  _handleFile(
    req: unknown,
    file: { stream: NodeJS.ReadableStream },
    cb: (error: Error | null, info?: { buffer?: Buffer; size?: number }) => void
  ): void;
}

const fileOfType = (mimetype: string): Express.Multer.File => ({ mimetype }) as Express.Multer.File;

describe("fileMulterOptions", () => {
  const options = fileMulterOptions(FileCategory.PIZZAS);

  it.each(FILE_CATEGORIES)("limits the file size to the %s policy", (category) => {
    const categoryOptions = fileMulterOptions(category);

    expect(categoryOptions.limits.fileSize).toBe(FILE_POLICIES[category].maxFileSize);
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

    options.fileFilter({}, fileOfType(mimetype), cb);

    expect(cb).toHaveBeenCalledWith(accepted ? null : expect.anything(), accepted);
  });

  it("rejects a disallowed type with the invalid file type code and the category's types", () => {
    const cb = jest.fn<(error: Error | null, accept: boolean) => void>();

    options.fileFilter({}, fileOfType("text/plain"), cb);

    expect(cb).toHaveBeenCalledWith(
      expect.objectContaining(
        domainError(HttpStatus.BAD_REQUEST, ERROR_CODES.UPLOAD_INVALID_FILE_TYPE, {
          allowed: IMAGE_FILE_POLICY.mimeTypes.join(", "),
        })
      ),
      false
    );
  });

  it("keeps the upload in memory instead of writing it to disk", async () => {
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
