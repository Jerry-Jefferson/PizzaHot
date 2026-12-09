import { PipeTransform, Injectable, HttpStatus } from "@nestjs/common";
import { extname } from "path";
import { ALLOWED_EXTENSIONS } from "./upload.constant.ts";
import { DomainException } from "../errors/index.ts";
import { ERROR_CODES } from "../contracts/error-codes.constant.ts";

@Injectable()
export class ImageValidationPipe implements PipeTransform {
  transform(file: Express.Multer.File | undefined): Express.Multer.File {
    if (!file) {
      throw new DomainException(
        HttpStatus.BAD_REQUEST,
        ERROR_CODES.UPLOAD_FILE_REQUIRED,
        "Image file is required"
      );
    }

    const ext = extname(file.originalname).toLowerCase();
    const extAllowed = (ALLOWED_EXTENSIONS as readonly string[]).includes(ext);
    if (!extAllowed) {
      const allowed = ALLOWED_EXTENSIONS.join(", ");
      throw new DomainException(
        HttpStatus.BAD_REQUEST,
        ERROR_CODES.UPLOAD_INVALID_FILE_TYPE,
        `Invalid file extension '${ext}'. Allowed extensions: ${allowed}`,
        { allowed }
      );
    }

    return file;
  }
}
