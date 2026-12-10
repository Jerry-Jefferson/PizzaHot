import type { Readable } from "stream";
import type { ImageCategory, NOT_MODIFIED } from "./upload.constant.ts";

export interface StoredImage {
  body: Readable;
  contentType: string;
  contentLength?: number;
  etag?: string;
}

export type OpenImageResult = StoredImage | typeof NOT_MODIFIED | null;

export interface IImageStorage {
  save(category: ImageCategory, file: Express.Multer.File): Promise<string>;
  open(urlPath: string, ifNoneMatch?: string): Promise<OpenImageResult>;
  remove(urlPath: string | null): Promise<boolean>;
}

export interface ImagePolicy {
  maxFileSize: number;
  allowedMimeTypes: readonly string[];
  allowedExtensions: readonly string[];
}
