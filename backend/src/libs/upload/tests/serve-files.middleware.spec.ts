import { describe, it, expect, jest, beforeEach } from "@jest/globals";
import express from "express";
import type { Express } from "express";
import type { AddressInfo } from "net";
import type { Server } from "http";
import { Readable } from "stream";
import type { ConfigService } from "@nestjs/config";
import { GetObjectCommand } from "@aws-sdk/client-s3";
import type { S3Client } from "@aws-sdk/client-s3";
import { createFileServeHandler } from "../serve-files.middleware.ts";
import { S3FileStorage } from "../s3-file-storage.service.ts";
import { FILE_CACHE_CONTROL, NOT_MODIFIED, UPLOADS_URL_PREFIX } from "../upload.constant.ts";
import type { IFileStorage, StoredFile } from "../upload.types.ts";

const PATH = "/pizzas/0b6f1c2e-3d4a-4b5c-8d9e-0f1a2b3c4d5e.png";

const storedFile = (overrides: Partial<StoredFile> = {}): StoredFile => ({
  body: Readable.from([Buffer.from("png-bytes")]),
  contentType: "image/png",
  contentDisposition: "inline",
  contentLength: 9,
  etag: '"e1"',
  ...overrides,
});

interface TestResponse {
  status: number;
  headers: Headers;
  body: string;
}

async function request(app: Express, path: string, init: RequestInit = {}): Promise<TestResponse> {
  const server: Server = await new Promise((resolve) => {
    const listening = app.listen(0, "127.0.0.1", () => resolve(listening));
  });
  try {
    const { port } = server.address() as AddressInfo;
    const response = await fetch(`http://127.0.0.1:${port}${path}`, init);
    return { status: response.status, headers: response.headers, body: await response.text() };
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

describe("createFileServeHandler", () => {
  let open: jest.Mock<IFileStorage["open"]>;
  let app: Express;

  beforeEach(() => {
    open = jest.fn<IFileStorage["open"]>();
    const storage: IFileStorage = {
      save: jest.fn<IFileStorage["save"]>(),
      open,
      remove: jest.fn<IFileStorage["remove"]>(),
    };
    app = express();
    app.use(UPLOADS_URL_PREFIX, createFileServeHandler(storage));
    app.use((_req, res) => res.status(418).end());
  });

  it("streams the file with its type, disposition, length, ETag, cache and nosniff headers", async () => {
    open.mockResolvedValue(storedFile());

    const response = await request(app, `${UPLOADS_URL_PREFIX}${PATH}`);

    expect(response.status).toBe(200);
    expect(Object.fromEntries(response.headers)).toMatchObject({
      "content-type": "image/png",
      "content-disposition": "inline",
      "content-length": "9",
      etag: '"e1"',
      "cache-control": FILE_CACHE_CONTROL,
      "x-content-type-options": "nosniff",
    });
  });

  it("sends the disposition storage chose for a download", async () => {
    const disposition = 'attachment; filename="0b6f1c2e-3d4a-4b5c-8d9e-0f1a2b3c4d5e.pdf"';
    open.mockResolvedValue(storedFile({ contentDisposition: disposition }));

    const response = await request(app, `${UPLOADS_URL_PREFIX}${PATH}`);

    expect(response.headers.get("content-disposition")).toBe(disposition);
  });

  it("sends the body bytes", async () => {
    open.mockResolvedValue(storedFile());

    const response = await request(app, `${UPLOADS_URL_PREFIX}${PATH}`);

    expect(response.body).toBe("png-bytes");
  });

  it("passes the full uploads path and the If-None-Match header to storage", async () => {
    open.mockResolvedValue(NOT_MODIFIED);

    await request(app, `${UPLOADS_URL_PREFIX}${PATH}`, { headers: { "If-None-Match": '"e1"' } });

    expect(open).toHaveBeenCalledWith(`${UPLOADS_URL_PREFIX}${PATH}`, '"e1"');
  });

  it("answers 304 when the image is not modified", async () => {
    open.mockResolvedValue(NOT_MODIFIED);

    const response = await request(app, `${UPLOADS_URL_PREFIX}${PATH}`);

    expect(response.status).toBe(304);
  });

  it("answers 404 when storage has no such image", async () => {
    open.mockResolvedValue(null);

    const response = await request(app, `${UPLOADS_URL_PREFIX}${PATH}`);

    expect(response.status).toBe(404);
  });

  it("answers 502 when storage fails before anything was sent", async () => {
    open.mockRejectedValue(new Error("seaweedfs down"));

    const response = await request(app, `${UPLOADS_URL_PREFIX}${PATH}`);

    expect(response.status).toBe(502);
  });

  it("answers HEAD with the headers and no body", async () => {
    const image = storedFile();
    open.mockResolvedValue(image);

    const response = await request(app, `${UPLOADS_URL_PREFIX}${PATH}`, { method: "HEAD" });

    expect(response.status).toBe(200);
    expect(response.headers.get("content-length")).toBe("9");
    expect(image.body.destroyed).toBe(true);
  });

  it("omits the length and ETag headers when storage does not know them", async () => {
    open.mockResolvedValue(storedFile({ contentLength: undefined, etag: undefined }));

    const response = await request(app, `${UPLOADS_URL_PREFIX}${PATH}`);

    expect(response.headers.get("etag")).toBeNull();
  });

  it("passes requests other than GET and HEAD to the next handler", async () => {
    const response = await request(app, `${UPLOADS_URL_PREFIX}${PATH}`, { method: "POST" });

    expect(response.status).toBe(418);
    expect(open).not.toHaveBeenCalled();
  });
});

describe("createFileServeHandler with S3FileStorage", () => {
  it("fetches the object whose key is the path below the uploads prefix", async () => {
    const send = jest
      .fn<(command: GetObjectCommand) => Promise<unknown>>()
      .mockResolvedValue({ Body: Readable.from([Buffer.from("png-bytes")]) });
    const config = { getOrThrow: () => "pizzahot-media" } as unknown as ConfigService;
    const storage = new S3FileStorage({ send } as unknown as S3Client, config);
    const app = express();
    app.use(UPLOADS_URL_PREFIX, createFileServeHandler(storage));

    const response = await request(app, `${UPLOADS_URL_PREFIX}${PATH}`);

    expect(response.status).toBe(200);
    expect(send.mock.calls[0][0]).toBeInstanceOf(GetObjectCommand);
    expect(send.mock.calls[0][0].input).toMatchObject({
      Bucket: "pizzahot-media",
      Key: PATH.slice(1),
    });
  });
});
