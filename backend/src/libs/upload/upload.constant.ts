import type { ImagePolicy } from "./image-storage.types.ts";

export const ImageCategory = {
  PIZZAS: "pizzas",
  USERS: "users",
} as const;

export type ImageCategory = (typeof ImageCategory)[keyof typeof ImageCategory];

export const IMAGE_CATEGORIES = [ImageCategory.PIZZAS, ImageCategory.USERS] as const;

export const UPLOADS_URL_PREFIX = "/uploads";

export const MAX_FILE_SIZE = 5 * 1024 * 1024;

export const ALLOWED_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

export const ALLOWED_EXTENSIONS = [".jpg", ".jpeg", ".png", ".webp"] as const;

const STANDARD_IMAGE_POLICY: ImagePolicy = {
  maxFileSize: MAX_FILE_SIZE,
  allowedMimeTypes: ALLOWED_MIME_TYPES,
  allowedExtensions: ALLOWED_EXTENSIONS,
};

export const IMAGE_POLICIES: Record<ImageCategory, ImagePolicy> = {
  [ImageCategory.PIZZAS]: STANDARD_IMAGE_POLICY,
  [ImageCategory.USERS]: STANDARD_IMAGE_POLICY,
};

export const IMAGE_KEY_PATTERN = /^(pizzas|users)\/[0-9a-f-]{36}\.(jpg|jpeg|png|webp)$/;

export const IMAGE_CACHE_CONTROL = "public, max-age=31536000, immutable";

export const IMAGE_STORAGE = Symbol("IMAGE_STORAGE");

export const S3_CLIENT = Symbol("S3_CLIENT");

export const NOT_MODIFIED = "not-modified";
