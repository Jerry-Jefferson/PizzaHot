import { Inject, Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { randomUUID } from "crypto";
import { extname } from "path";
import { Readable } from "stream";
import {
  IMAGE_CACHE_CONTROL,
  IMAGE_KEY_PATTERN,
  S3_CLIENT,
  UPLOADS_URL_PREFIX,
} from "./upload.constant.ts";
import type { ImageCategory } from "./upload.constant.ts";

import { NOT_MODIFIED } from "./upload.constant.ts";
import type { IImageStorage, OpenImageResult } from "./image-storage.types.ts";

function httpStatusOf(error: unknown): number | undefined {
  return (error as { $metadata?: { httpStatusCode?: number } } | undefined)?.$metadata
    ?.httpStatusCode;
}

@Injectable()
export class S3ImageStorage implements IImageStorage {
  private readonly logger = new Logger(S3ImageStorage.name);
  private readonly bucket: string;

  constructor(
    @Inject(S3_CLIENT)
    private readonly s3: S3Client,
    config: ConfigService
  ) {
    this.bucket = config.getOrThrow<string>("S3_BUCKET");
  }

  async save(category: ImageCategory, file: Express.Multer.File): Promise<string> {
    const key = `${category}/${randomUUID()}${extname(file.originalname).toLowerCase()}`;

    await this.s3.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: file.buffer,
        ContentType: file.mimetype,
        ContentLength: file.size,
        CacheControl: IMAGE_CACHE_CONTROL,
      })
    );

    return `${UPLOADS_URL_PREFIX}/${key}`;
  }

  async open(urlPath: string, ifNoneMatch?: string): Promise<OpenImageResult> {
    const key = this.toKey(urlPath);
    if (!key) return null;

    try {
      const response = await this.s3.send(
        new GetObjectCommand({ Bucket: this.bucket, Key: key, IfNoneMatch: ifNoneMatch })
      );
      if (!(response.Body instanceof Readable)) {
        throw new Error(`Object "${key}" came back without a readable body`);
      }

      return {
        body: response.Body,
        contentType: response.ContentType ?? "application/octet-stream",
        contentLength: response.ContentLength,
        etag: response.ETag,
      };
    } catch (error) {
      const status = httpStatusOf(error);
      if (status === 304) return NOT_MODIFIED;
      if (status === 404) return null;

      throw error;
    }
  }

  async remove(urlPath: string | null): Promise<boolean> {
    if (!urlPath) return false;

    const key = this.toKey(urlPath);
    if (!key) {
      this.logger.error(`Refusing to delete "${urlPath}": it is not a valid image path`);
      return false;
    }

    try {
      await this.s3.send(new HeadObjectCommand({ Bucket: this.bucket, Key: key }));
    } catch (error) {
      if (httpStatusOf(error) === 404) {
        this.logger.warn(`Nothing to delete at ${key}, it is already gone`);
        return false;
      }

      throw error;
    }

    await this.s3.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: key }));
    return true;
  }

  private toKey(urlPath: string): string | null {
    const prefix = `${UPLOADS_URL_PREFIX}/`;
    const key = urlPath.startsWith(prefix) ? urlPath.slice(prefix.length) : urlPath;

    return IMAGE_KEY_PATTERN.test(key) ? key : null;
  }
}
