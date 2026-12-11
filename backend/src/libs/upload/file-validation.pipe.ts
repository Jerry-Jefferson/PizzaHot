import { HttpStatus } from "@nestjs/common";
import type { PipeTransform } from "@nestjs/common";
import { extname } from "path";
import { FILE_POLICIES, FILE_TYPES } from "./upload.constant.ts";
import type { FileCategory } from "./upload.constant.ts";
import { allowedExtensionsFor, detectMimeType, isMimeType } from "./upload.util.ts";
import type { FileTypeDefinition } from "./upload.types.ts";
import { DomainException } from "../errors/index.ts";
import { ERROR_CODES } from "../contracts/error-codes.constant.ts";

export class FileValidationPipe implements PipeTransform {
  constructor(private readonly category: FileCategory) {}

  transform(file: Express.Multer.File | undefined): Express.Multer.File {
    if (!file) {
      throw new DomainException(
        HttpStatus.BAD_REQUEST,
        ERROR_CODES.UPLOAD_FILE_REQUIRED,
        "File is required"
      );
    }

    const extension = extname(file.originalname).toLowerCase();
    const allowedExtensions = allowedExtensionsFor(this.category);
    if (!allowedExtensions.includes(extension)) {
      const allowed = allowedExtensions.join(", ");
      throw new DomainException(
        HttpStatus.BAD_REQUEST,
        ERROR_CODES.UPLOAD_INVALID_FILE_TYPE,
        `Invalid file extension '${extension}'. Allowed extensions: ${allowed}`,
        { allowed }
      );
    }

    const declaredType = this.declaredType(file.mimetype);
    if (
      !declaredType ||
      !declaredType.extensions.includes(extension) ||
      (declaredType.signature !== null && detectMimeType(file.buffer) !== file.mimetype)
    ) {
      const allowed = FILE_POLICIES[this.category].mimeTypes.join(", ");
      throw new DomainException(
        HttpStatus.BAD_REQUEST,
        ERROR_CODES.UPLOAD_INVALID_FILE_TYPE,
        `File content does not match its declared type '${file.mimetype}'`,
        { allowed }
      );
    }

    return file;
  }

  private declaredType(mimeType: string): FileTypeDefinition | null {
    const allowed: readonly string[] = FILE_POLICIES[this.category].mimeTypes;
    return isMimeType(mimeType) && allowed.includes(mimeType) ? FILE_TYPES[mimeType] : null;
  }
}
