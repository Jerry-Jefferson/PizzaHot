import { Logger } from "@nestjs/common";
import type { NextFunction, Request, RequestHandler, Response } from "express";
import { pipeline } from "stream/promises";
import { IMAGE_CACHE_CONTROL } from "./upload.constant.ts";
import { NOT_MODIFIED } from "./upload.constant.ts";

import type { IImageStorage } from "./image-storage.types.ts";

const logger = new Logger("ServeImages");

export function createImageServeHandler(storage: IImageStorage): RequestHandler {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (req.method !== "GET" && req.method !== "HEAD") {
      next();
      return;
    }

    serveImage(storage, req, res).catch((error: unknown) => {
      logger.error(`Failed to serve image "${req.originalUrl}": ${String(error)}`);
      if (res.headersSent) {
        res.destroy();
        return;
      }
      res.sendStatus(502);
    });
  };
}

async function serveImage(storage: IImageStorage, req: Request, res: Response): Promise<void> {
  const image = await storage.open(`${req.baseUrl}${req.path}`, req.get("if-none-match"));

  if (image === null) {
    res.sendStatus(404);
    return;
  }

  if (image === NOT_MODIFIED) {
    res.status(304).end();
    return;
  }

  res.setHeader("Content-Type", image.contentType);
  res.setHeader("Cache-Control", IMAGE_CACHE_CONTROL);
  res.setHeader("X-Content-Type-Options", "nosniff");
  if (image.contentLength !== undefined) {
    res.setHeader("Content-Length", String(image.contentLength));
  }
  if (image.etag) {
    res.setHeader("ETag", image.etag);
  }

  if (req.method === "HEAD") {
    image.body.destroy();
    res.end();
    return;
  }

  await pipeline(image.body, res);
}
