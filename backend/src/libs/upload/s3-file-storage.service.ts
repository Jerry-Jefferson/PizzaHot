import { Inject, Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { basename } from "path";
import { Readable } from "stream";
import {
  FALLBACK_CONTENT_TYPE,
  FILE_CACHE_CONTROL,
  NOT_MODIFIED,
  S3_CLIENT,
} from "./upload.constant.ts";
import type { FileCategory } from "./upload.constant.ts";
import { contentDispositionFor, createFileKey, toFileKey, toUrlPath } from "./upload.util.ts";
import type { IFileStorage, OpenFileResult } from "./upload.types.ts";

function httpStatusOf(error: unknown): number | undefined {
  return (error as { $metadata?: { httpStatusCode?: number } } | undefined)?.$metadata
    ?.httpStatusCode;
}

@Injectable()
export class S3FileStorage implements IFileStorage {
  private readonly logger = new Logger(S3FileStorage.name);
  private readonly bucket: string;

  constructor(
    @Inject(S3_CLIENT)
    private readonly s3: S3Client,
    config: ConfigService
  ) {
    this.bucket = config.getOrThrow<string>("S3_BUCKET");
  }

  async save(category: FileCategory, file: Express.Multer.File): Promise<string> {
    const key = createFileKey(category, file.originalname);

    await this.s3.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: file.buffer,
        ContentType: file.mimetype,
        ContentLength: file.size,
        CacheControl: FILE_CACHE_CONTROL,
      })
    );

    return toUrlPath(key);
  }

  async open(urlPath: string, ifNoneMatch?: string): Promise<OpenFileResult> {
    const key = toFileKey(urlPath);
    if (!key) return null;

    try {
      const response = await this.s3.send(
        new GetObjectCommand({ Bucket: this.bucket, Key: key, IfNoneMatch: ifNoneMatch })
      );
      if (!(response.Body instanceof Readable)) {
        throw new Error(`Object "${key}" came back without a readable body`);
      }

      const contentType = response.ContentType ?? FALLBACK_CONTENT_TYPE;
      return {
        body: response.Body,
        contentType,
        contentDisposition: contentDispositionFor(contentType, basename(key)),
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

    const key = toFileKey(urlPath);
    if (!key) {
      this.logger.error(`Refusing to delete "${urlPath}": it is not a valid file path`);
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
}
