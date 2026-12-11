import { randomUUID } from "crypto";
import { extname } from "path";
import { FILE_POLICIES, FILE_TYPES, UPLOADS_URL_PREFIX } from "./upload.constant.ts";
import type { FileCategory } from "./upload.constant.ts";
import type { FileTypeDefinition, MimeType } from "./upload.types.ts";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

// upload.constant.ts imports the signature helpers below to build FILE_TYPES, so this module
// must not read its constants at top level: in that import cycle they are not initialized yet.
function registeredTypes(): [MimeType, FileTypeDefinition][] {
  return Object.entries(FILE_TYPES) as [MimeType, FileTypeDefinition][];
}

export function startsWithBytes(...signature: number[]): (bytes: Buffer) => boolean {
  return (bytes) =>
    bytes.length >= signature.length && signature.every((byte, index) => bytes[index] === byte);
}

export function riffWithFormat(format: string): (bytes: Buffer) => boolean {
  return (bytes) =>
    bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === format;
}

export function isMimeType(value: string): value is MimeType {
  return Object.hasOwn(FILE_TYPES, value);
}

export function detectMimeType(bytes: Buffer | undefined): MimeType | null {
  if (!bytes) return null;

  const match = registeredTypes().find(([, type]) => type.signature?.(bytes) ?? false);
  return match ? match[0] : null;
}

export function mimeTypeForExtension(extension: string): MimeType | null {
  const match = registeredTypes().find(([, type]) => type.extensions.includes(extension));
  return match ? match[0] : null;
}

export function allowedExtensionsFor(category: FileCategory): string[] {
  return FILE_POLICIES[category].mimeTypes.flatMap((mimeType) => FILE_TYPES[mimeType].extensions);
}

export function contentDispositionFor(contentType: string, fileName: string): string {
  if (isMimeType(contentType) && FILE_TYPES[contentType].disposition === "inline") {
    return "inline";
  }

  return `attachment; filename="${fileName}"`;
}

export function isFileCategory(value: string): value is FileCategory {
  return Object.hasOwn(FILE_POLICIES, value);
}

export function createFileKey(category: FileCategory, originalName: string): string {
  return `${category}/${randomUUID()}${extname(originalName).toLowerCase()}`;
}

export function isValidFileKey(key: string): boolean {
  const parts = key.split("/");
  if (parts.length !== 2) return false;

  const [category, fileName] = parts;
  if (!isFileCategory(category)) return false;

  const extension = extname(fileName);
  const id = fileName.slice(0, fileName.length - extension.length);

  return UUID_PATTERN.test(id) && allowedExtensionsFor(category).includes(extension);
}

export function toFileKey(urlPathOrKey: string): string | null {
  const prefix = `${UPLOADS_URL_PREFIX}/`;
  const key = urlPathOrKey.startsWith(prefix) ? urlPathOrKey.slice(prefix.length) : urlPathOrKey;

  return isValidFileKey(key) ? key : null;
}

export function toUrlPath(key: string): string {
  return `${UPLOADS_URL_PREFIX}/${key}`;
}
