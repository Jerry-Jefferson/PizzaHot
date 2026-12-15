import { describe, it, expect, jest, beforeEach } from "@jest/globals";
import type { ConfigService } from "@nestjs/config";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
} from "@aws-sdk/client-s3";
import type { S3Client } from "@aws-sdk/client-s3";
import { Readable } from "stream";
import { S3FileStorage } from "../s3-file-storage.service.ts";
import { FILE_CACHE_CONTROL, FileCategory } from "../upload.constant.ts";
import { NOT_MODIFIED } from "../upload.constant.ts";

const BUCKET = "pizzahot-media";
const KEY = "pizzas/0b6f1c2e-3d4a-4b5c-8d9e-0f1a2b3c4d5e.png";
const URL_PATH = `/uploads/${KEY}`;

type SentCommand = { input: Record<string, unknown> };

const s3Error = (httpStatusCode: number): Error =>
  Object.assign(new Error(`S3 ${httpStatusCode}`), { $metadata: { httpStatusCode } });

const upload = (overrides: Partial<Express.Multer.File> = {}): Express.Multer.File =>
  ({
    originalname: "My Holiday Photo.PNG",
    mimetype: "image/png",
    size: 3,
    buffer: Buffer.from("abc"),
    ...overrides,
  }) as Express.Multer.File;

describe("S3FileStorage", () => {
  let send: jest.Mock<(command: SentCommand) => Promise<unknown>>;
  let storage: S3FileStorage;

  const sentCommands = (): SentCommand[] => send.mock.calls.map(([command]) => command);

  beforeEach(() => {
    send = jest.fn<(command: SentCommand) => Promise<unknown>>().mockResolvedValue({});
    const config = { getOrThrow: jest.fn().mockReturnValue(BUCKET) };
    storage = new S3FileStorage(
      { send } as unknown as S3Client,
      config as unknown as ConfigService
    );
  });

  describe("save", () => {
    it("returns the uploads path of a uuid key that keeps only the lowercased extension", async () => {
      const path = await storage.save(FileCategory.USERS, upload());

      expect(path).toMatch(/^\/uploads\/users\/[0-9a-f-]{36}\.png$/);
    });

    it("puts the bytes under that key with the type, size and cache headers", async () => {
      const file = upload();

      const path = await storage.save(FileCategory.PIZZAS, file);

      const [command] = sentCommands();
      expect(command).toBeInstanceOf(PutObjectCommand);
      expect(command.input).toEqual({
        Bucket: BUCKET,
        Key: path.replace("/uploads/", ""),
        Body: file.buffer,
        ContentType: "image/png",
        ContentLength: 3,
        CacheControl: FILE_CACHE_CONTROL,
      });
    });

    it("rethrows when the upload fails", async () => {
      send.mockRejectedValue(s3Error(500));

      await expect(storage.save(FileCategory.PIZZAS, upload())).rejects.toThrow("S3 500");
    });
  });

  describe("open", () => {
    it("returns the object stream with its metadata", async () => {
      const body = Readable.from(["abc"]);
      send.mockResolvedValue({
        Body: body,
        ContentType: "image/png",
        ContentLength: 3,
        ETag: '"e1"',
      });

      const result = await storage.open(URL_PATH);

      expect(result).toEqual({
        body,
        contentType: "image/png",
        contentDisposition: "inline",
        contentLength: 3,
        etag: '"e1"',
      });
    });

    it("asks for the key with the given ETag", async () => {
      send.mockResolvedValue({ Body: Readable.from(["abc"]) });

      await storage.open(URL_PATH, '"e1"');

      const [command] = sentCommands();
      expect(command).toBeInstanceOf(GetObjectCommand);
      expect(command.input).toEqual({ Bucket: BUCKET, Key: KEY, IfNoneMatch: '"e1"' });
    });

    it("falls back to a generic content type when the object has none", async () => {
      send.mockResolvedValue({ Body: Readable.from(["abc"]) });

      const result = await storage.open(URL_PATH);

      expect(result).toMatchObject({ contentType: "application/octet-stream" });
    });

    it("serves a type that is not registered as inline as an attachment named after the key", async () => {
      send.mockResolvedValue({ Body: Readable.from(["abc"]), ContentType: "text/html" });

      const result = await storage.open(URL_PATH);

      expect(result).toMatchObject({
        contentDisposition: `attachment; filename="${KEY.split("/")[1]}"`,
      });
    });

    it("returns not-modified when the ETag still matches", async () => {
      send.mockRejectedValue(s3Error(304));

      await expect(storage.open(URL_PATH, '"e1"')).resolves.toBe(NOT_MODIFIED);
    });

    it("returns null when the object does not exist", async () => {
      send.mockRejectedValue(s3Error(404));

      await expect(storage.open(URL_PATH)).resolves.toBeNull();
    });

    it.each([
      "/uploads/../.env",
      "/uploads/pizzas/%2e%2e%2fx.png",
      "/uploads/pizzas/nested/0b6f1c2e-3d4a-4b5c-8d9e-0f1a2b3c4d5e.png",
      "/uploads/orders/0b6f1c2e-3d4a-4b5c-8d9e-0f1a2b3c4d5e.png",
      "/uploads/pizzas/0b6f1c2e-3d4a-4b5c-8d9e-0f1a2b3c4d5e.svg",
    ])("returns null without calling S3 for the invalid path %s", async (path) => {
      const result = await storage.open(path);

      expect(result).toBeNull();
      expect(send).not.toHaveBeenCalled();
    });

    it("rethrows other S3 errors", async () => {
      send.mockRejectedValue(s3Error(500));

      await expect(storage.open(URL_PATH)).rejects.toThrow("S3 500");
    });

    it("throws when the body is not a readable stream", async () => {
      send.mockResolvedValue({ Body: undefined });

      await expect(storage.open(URL_PATH)).rejects.toThrow(/without a readable body/);
    });
  });

  describe("remove", () => {
    it("checks the object exists, deletes it and returns true", async () => {
      const removed = await storage.remove(URL_PATH);

      expect(removed).toBe(true);
      const [head, del] = sentCommands();
      expect(head).toBeInstanceOf(HeadObjectCommand);
      expect(head.input).toEqual({ Bucket: BUCKET, Key: KEY });
      expect(del).toBeInstanceOf(DeleteObjectCommand);
      expect(del.input).toEqual({ Bucket: BUCKET, Key: KEY });
    });

    it("accepts a bare key without the uploads prefix", async () => {
      const removed = await storage.remove(KEY);

      expect(removed).toBe(true);
    });

    it("returns false without calling S3 when there is no path", async () => {
      const removed = await storage.remove(null);

      expect(removed).toBe(false);
      expect(send).not.toHaveBeenCalled();
    });

    it("returns false without calling S3 when the path is not a valid image key", async () => {
      const removed = await storage.remove("/uploads/../../etc/passwd");

      expect(removed).toBe(false);
      expect(send).not.toHaveBeenCalled();
    });

    it("returns false and deletes nothing when the object is already gone", async () => {
      send.mockRejectedValueOnce(s3Error(404));

      const removed = await storage.remove(URL_PATH);

      expect(removed).toBe(false);
      expect(send).toHaveBeenCalledTimes(1);
    });

    it("rethrows when the existence check fails for another reason", async () => {
      send.mockRejectedValueOnce(s3Error(503));

      await expect(storage.remove(URL_PATH)).rejects.toThrow("S3 503");
    });

    it("rethrows when the delete fails", async () => {
      send.mockResolvedValueOnce({}).mockRejectedValueOnce(s3Error(500));

      await expect(storage.remove(URL_PATH)).rejects.toThrow("S3 500");
    });
  });
});
