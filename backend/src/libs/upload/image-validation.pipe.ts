import { PipeTransform, Injectable, HttpStatus } from "@nestjs/common";
import { extname } from "path";
import { ALLOWED_EXTENSIONS, ALLOWED_MIME_TYPES } from "./upload.constant.ts";
import { DomainException } from "../errors/index.ts";
import { ERROR_CODES } from "../contracts/error-codes.constant.ts";

const JPEG_SIGNATURE = [0xff, 0xd8, 0xff];
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

function startsWith(buffer: Buffer, signature: number[], offset = 0): boolean {
  return signature.every((byte, index) => buffer[offset + index] === byte);
}

export function detectImageMimeType(buffer: Buffer | undefined): string | null {
  if (!buffer) return null;
  if (startsWith(buffer, JPEG_SIGNATURE)) return "image/jpeg";
  if (startsWith(buffer, PNG_SIGNATURE)) return "image/png";

  const isWebp =
    buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP";
  return isWebp ? "image/webp" : null;
}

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

    const detectedType = detectImageMimeType(file.buffer);
    if (detectedType !== file.mimetype) {
      const allowed = ALLOWED_MIME_TYPES.join(", ");
      throw new DomainException(
        HttpStatus.BAD_REQUEST,
        ERROR_CODES.UPLOAD_INVALID_FILE_TYPE,
        `File content does not match its declared type '${file.mimetype}'`,
        { allowed }
      );
    }

    return file;
  }
}
