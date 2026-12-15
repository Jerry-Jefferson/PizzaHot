import type { Readable } from "stream";
import type { FILE_TYPES, FileCategory, NOT_MODIFIED } from "./upload.constant.ts";

export type ContentDisposition = "inline" | "attachment";

export interface FileTypeDefinition {
  extensions: readonly string[];
  signature: ((bytes: Buffer) => boolean) | null;
  disposition: ContentDisposition;
}

export type MimeType = keyof typeof FILE_TYPES;

export interface FilePolicy {
  maxFileSize: number;
  mimeTypes: readonly MimeType[];
}

export interface StoredFile {
  body: Readable;
  contentType: string;
  contentDisposition: string;
  contentLength?: number;
  etag?: string;
}

export type OpenFileResult = StoredFile | typeof NOT_MODIFIED | null;

export interface IFileStorage {
  save(category: FileCategory, file: Express.Multer.File): Promise<string>;
  open(urlPath: string, ifNoneMatch?: string): Promise<OpenFileResult>;
  remove(urlPath: string | null): Promise<boolean>;
}
