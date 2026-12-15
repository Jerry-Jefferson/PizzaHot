import { Logger } from "@nestjs/common";
import type { NextFunction, Request, RequestHandler, Response } from "express";
import { pipeline } from "stream/promises";
import { FILE_CACHE_CONTROL, NOT_MODIFIED } from "./upload.constant.ts";
import type { IFileStorage } from "./upload.types.ts";

const logger = new Logger("ServeFiles");

export function createFileServeHandler(storage: IFileStorage): RequestHandler {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (req.method !== "GET" && req.method !== "HEAD") {
      next();
      return;
    }

    serveFile(storage, req, res).catch((error: unknown) => {
      logger.error(`Failed to serve file "${req.originalUrl}": ${String(error)}`);
      if (res.headersSent) {
        res.destroy();
        return;
      }
      res.sendStatus(502);
    });
  };
}

async function serveFile(storage: IFileStorage, req: Request, res: Response): Promise<void> {
  const file = await storage.open(`${req.baseUrl}${req.path}`, req.get("if-none-match"));

  if (file === null) {
    res.sendStatus(404);
    return;
  }

  if (file === NOT_MODIFIED) {
    res.status(304).end();
    return;
  }

  res.setHeader("Content-Type", file.contentType);
  res.setHeader("Content-Disposition", file.contentDisposition);
  res.setHeader("Cache-Control", FILE_CACHE_CONTROL);
  res.setHeader("X-Content-Type-Options", "nosniff");
  if (file.contentLength !== undefined) {
    res.setHeader("Content-Length", String(file.contentLength));
  }
  if (file.etag) {
    res.setHeader("ETag", file.etag);
  }

  if (req.method === "HEAD") {
    file.body.destroy();
    res.end();
    return;
  }

  await pipeline(file.body, res);
}
