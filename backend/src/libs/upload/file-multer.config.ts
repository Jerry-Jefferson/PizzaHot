import { HttpStatus } from "@nestjs/common";
import { memoryStorage } from "multer";
import { FILE_POLICIES } from "./upload.constant.ts";
import type { FileCategory } from "./upload.constant.ts";
import { DomainException } from "../errors/index.ts";
import { ERROR_CODES } from "../contracts/error-codes.constant.ts";

export function fileMulterOptions(category: FileCategory) {
  const policy = FILE_POLICIES[category];
  const allowedMimeTypes: readonly string[] = policy.mimeTypes;

  return {
    storage: memoryStorage(),
    limits: {
      fileSize: policy.maxFileSize,
    },
    fileFilter(
      _req: Express.Request,
      file: Express.Multer.File,
      cb: (error: Error | null, acceptFile: boolean) => void
    ) {
      if (allowedMimeTypes.includes(file.mimetype)) {
        cb(null, true);
        return;
      }

      const allowed = allowedMimeTypes.join(", ");
      cb(
        new DomainException(
          HttpStatus.BAD_REQUEST,
          ERROR_CODES.UPLOAD_INVALID_FILE_TYPE,
          `Invalid file type '${file.mimetype}'. Allowed: ${allowed}`,
          { allowed }
        ),
        false
      );
    },
  };
}
