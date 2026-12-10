import { HttpStatus } from "@nestjs/common";
import { memoryStorage } from "multer";
import { IMAGE_POLICIES } from "./upload.constant.ts";
import type { ImageCategory } from "./upload.constant.ts";
import { DomainException } from "../errors/index.ts";
import { ERROR_CODES } from "../contracts/error-codes.constant.ts";

export function imageMulterOptions(category: ImageCategory) {
  const policy = IMAGE_POLICIES[category];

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
      if (policy.allowedMimeTypes.includes(file.mimetype)) {
        cb(null, true);
        return;
      }

      const allowed = policy.allowedMimeTypes.join(", ");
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
