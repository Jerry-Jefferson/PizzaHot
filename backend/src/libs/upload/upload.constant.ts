import { riffWithFormat, startsWithBytes } from "./upload.util.ts";
import type { FilePolicy, FileTypeDefinition } from "./upload.types.ts";

export const FILE_TYPES = {
  "image/jpeg": {
    extensions: [".jpg", ".jpeg"],
    signature: startsWithBytes(0xff, 0xd8, 0xff),
    disposition: "inline",
  },
  "image/png": {
    extensions: [".png"],
    signature: startsWithBytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a),
    disposition: "inline",
  },
  "image/webp": {
    extensions: [".webp"],
    signature: riffWithFormat("WEBP"),
    disposition: "inline",
  },
} as const satisfies Record<string, FileTypeDefinition>;

export const FileCategory = {
  PIZZAS: "pizzas",
  USERS: "users",
} as const;

export type FileCategory = (typeof FileCategory)[keyof typeof FileCategory];

export const FILE_CATEGORIES = [FileCategory.PIZZAS, FileCategory.USERS] as const;

export const UPLOADS_URL_PREFIX = "/uploads";

export const IMAGE_FILE_POLICY: FilePolicy = {
  maxFileSize: 5 * 1024 * 1024,
  mimeTypes: ["image/jpeg", "image/png", "image/webp"],
};

export const FILE_POLICIES: Record<FileCategory, FilePolicy> = {
  [FileCategory.PIZZAS]: IMAGE_FILE_POLICY,
  [FileCategory.USERS]: IMAGE_FILE_POLICY,
};

export const FILE_CACHE_CONTROL = "public, max-age=31536000, immutable";

export const FALLBACK_CONTENT_TYPE = "application/octet-stream";

export const FILE_STORAGE = Symbol("FILE_STORAGE");

export const S3_CLIENT = Symbol("S3_CLIENT");

export const NOT_MODIFIED = "not-modified";
