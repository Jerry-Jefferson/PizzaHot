import { describe, it, expect } from "@jest/globals";
import { HttpStatus } from "@nestjs/common";
import { ImageValidationPipe } from "../image-validation.pipe.ts";
import { ALLOWED_EXTENSIONS } from "../upload.constant.ts";
import { ERROR_CODES } from "../../contracts/error-codes.constant.ts";
import { domainError } from "../../mocks/domain-error.mock.ts";

function fileNamed(originalname: string): Express.Multer.File {
  return { originalname } as Express.Multer.File;
}

describe("ImageValidationPipe", () => {
  const pipe = new ImageValidationPipe();

  it("accepts every allowed extension", () => {
    for (const extension of ALLOWED_EXTENSIONS) {
      const file = fileNamed(`photo${extension}`);
      expect(pipe.transform(file)).toBe(file);
    }
  });

  it("accepts an extension written in capitals", () => {
    const file = fileNamed("PHOTO.PNG");
    expect(pipe.transform(file)).toBe(file);
  });

  it("refuses a missing file", () => {
    expect(() => pipe.transform(undefined)).toThrow(
      expect.objectContaining(domainError(HttpStatus.BAD_REQUEST, ERROR_CODES.UPLOAD_FILE_REQUIRED))
    );
  });

  it("refuses a disallowed extension and says which", () => {
    expect(() => pipe.transform(fileNamed("script.exe"))).toThrow(/Invalid file extension '\.exe'/);
  });

  it("refuses a name with no extension", () => {
    expect(() => pipe.transform(fileNamed("photo"))).toThrow(
      expect.objectContaining(
        domainError(HttpStatus.BAD_REQUEST, ERROR_CODES.UPLOAD_INVALID_FILE_TYPE, {
          allowed: ALLOWED_EXTENSIONS.join(", "),
        })
      )
    );
  });

  it("refuses a name that disagrees with an image MIME type", () => {
    expect(() => pipe.transform(fileNamed("disguised.txt"))).toThrow(
      expect.objectContaining(
        domainError(HttpStatus.BAD_REQUEST, ERROR_CODES.UPLOAD_INVALID_FILE_TYPE, {
          allowed: ALLOWED_EXTENSIONS.join(", "),
        })
      )
    );
  });
});
