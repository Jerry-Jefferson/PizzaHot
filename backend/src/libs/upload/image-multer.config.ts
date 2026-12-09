import { HttpStatus } from "@nestjs/common";
import { diskStorage } from "multer";
import { extname } from "path";
import { mkdirSync } from "fs";
import { randomUUID } from "crypto";
import { ALLOWED_MIME_TYPES, MAX_FILE_SIZE, categoryDir } from "./upload.constant.ts";
import type { ImageCategory } from "./upload.constant.ts";
import { DomainException } from "../errors/index.ts";
import { ERROR_CODES } from "../contracts/error-codes.constant.ts";

export function imageMulterOptions(category: ImageCategory) {
  const destination = categoryDir(category);

  return {
    storage: diskStorage({
      destination(_req, _file, cb) {
        mkdirSync(destination, { recursive: true });
        cb(null, destination);
      },
      filename(_req, file, cb) {
        cb(null, `${randomUUID()}${extname(file.originalname).toLowerCase()}`);
      },
    }),
    limits: {
      fileSize: MAX_FILE_SIZE,
    },
    fileFilter(
      _req: Express.Request,
      file: Express.Multer.File,
      cb: (error: Error | null, acceptFile: boolean) => void
    ) {
      if ((ALLOWED_MIME_TYPES as readonly string[]).includes(file.mimetype)) {
        cb(null, true);
        return;
      }

      const allowed = ALLOWED_MIME_TYPES.join(", ");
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
