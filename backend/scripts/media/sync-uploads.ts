import {
  GetObjectCommand,
  HeadObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { createWriteStream } from "fs";
import { mkdir, readFile, readdir, stat } from "fs/promises";
import { dirname, extname, join } from "path";
import { Readable } from "stream";
import { pipeline } from "stream/promises";
import { isValidFileKey, mimeTypeForExtension } from "../../src/libs/upload/upload.util.ts";
import {
  FALLBACK_CONTENT_TYPE,
  FILE_CACHE_CONTROL,
  FILE_CATEGORIES,
} from "../../src/libs/upload/upload.constant.ts";

type Direction = "up" | "down";

interface Options {
  direction: Direction;
  dryRun: boolean;
}

interface Summary {
  copied: string[];
  skipped: string[];
  invalid: string[];
}

const UPLOADS_DIR = join(process.cwd(), "uploads");

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} is not set. Copy the S3_* block from .env.example into .env.`);
  }
  return value;
}

function parseOptions(argv: string[]): Options {
  const options: Options = { direction: "up", dryRun: false };

  for (const arg of argv) {
    if (arg === "--dry-run") {
      options.dryRun = true;
    } else if (arg === "--direction=up" || arg === "--direction=down") {
      options.direction = arg.slice("--direction=".length) as Direction;
    } else {
      throw new Error(`Unknown argument "${arg}". Use [--dry-run] [--direction=up|down].`);
    }
  }

  return options;
}

function httpStatusOf(error: unknown): number | undefined {
  return (error as { $metadata?: { httpStatusCode?: number } } | undefined)?.$metadata
    ?.httpStatusCode;
}

async function remoteSize(s3: S3Client, bucket: string, key: string): Promise<number | null> {
  try {
    const head = await s3.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
    return head.ContentLength ?? null;
  } catch (error) {
    if (httpStatusOf(error) === 404) return null;
    throw error;
  }
}

async function localSize(path: string): Promise<number | null> {
  try {
    return (await stat(path)).size;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}

async function localKeys(): Promise<string[]> {
  const keys: string[] = [];

  for (const category of FILE_CATEGORIES) {
    let names: string[];
    try {
      names = await readdir(join(UPLOADS_DIR, category));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") continue;
      throw error;
    }
    keys.push(...names.map((name) => `${category}/${name}`));
  }

  return keys.sort();
}

async function remoteKeys(s3: S3Client, bucket: string): Promise<string[]> {
  const keys: string[] = [];

  for (const category of FILE_CATEGORIES) {
    let continuationToken: string | undefined;
    do {
      const page = await s3.send(
        new ListObjectsV2Command({
          Bucket: bucket,
          Prefix: `${category}/`,
          ContinuationToken: continuationToken,
        })
      );
      keys.push(...(page.Contents ?? []).flatMap((object) => (object.Key ? [object.Key] : [])));
      continuationToken = page.IsTruncated ? page.NextContinuationToken : undefined;
    } while (continuationToken);
  }

  return keys.sort();
}

async function uploadLocalFiles(s3: S3Client, bucket: string, dryRun: boolean): Promise<Summary> {
  const summary: Summary = { copied: [], skipped: [], invalid: [] };

  for (const key of await localKeys()) {
    if (!isValidFileKey(key)) {
      summary.invalid.push(key);
      continue;
    }

    const path = join(UPLOADS_DIR, key);
    const size = await localSize(path);
    if (size !== null && (await remoteSize(s3, bucket, key)) === size) {
      summary.skipped.push(key);
      continue;
    }

    if (!dryRun) {
      await s3.send(
        new PutObjectCommand({
          Bucket: bucket,
          Key: key,
          Body: await readFile(path),
          ContentType: mimeTypeForExtension(extname(key)) ?? FALLBACK_CONTENT_TYPE,
          CacheControl: FILE_CACHE_CONTROL,
        })
      );
    }
    summary.copied.push(key);
  }

  return summary;
}

async function downloadBucketObjects(
  s3: S3Client,
  bucket: string,
  dryRun: boolean
): Promise<Summary> {
  const summary: Summary = { copied: [], skipped: [], invalid: [] };

  for (const key of await remoteKeys(s3, bucket)) {
    if (!isValidFileKey(key)) {
      summary.invalid.push(key);
      continue;
    }

    const path = join(UPLOADS_DIR, key);
    if ((await localSize(path)) === (await remoteSize(s3, bucket, key))) {
      summary.skipped.push(key);
      continue;
    }

    if (!dryRun) {
      const object = await s3.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
      if (!(object.Body instanceof Readable)) {
        throw new Error(`Object "${key}" came back without a readable body`);
      }
      await mkdir(dirname(path), { recursive: true });
      await pipeline(object.Body, createWriteStream(path));
    }
    summary.copied.push(key);
  }

  return summary;
}

function printSummary(summary: Summary, options: Options, bucket: string): void {
  const target = options.direction === "up" ? `bucket "${bucket}"` : `"${UPLOADS_DIR}"`;
  const verb = options.dryRun ? "Would copy" : "Copied";

  for (const key of summary.copied) console.log(`${verb}: ${key}`);
  for (const key of summary.invalid) console.warn(`Not a valid file key, left alone: ${key}`);

  console.log(
    `${options.dryRun ? "[dry run] " : ""}${verb} ${summary.copied.length} to ${target}, ` +
      `skipped ${summary.skipped.length} already in sync, ${summary.invalid.length} invalid.`
  );
}

async function main(): Promise<void> {
  const options = parseOptions(process.argv.slice(2));
  const bucket = requireEnv("S3_BUCKET");
  const s3 = new S3Client({
    endpoint: requireEnv("S3_ENDPOINT"),
    region: process.env.S3_REGION ?? "us-east-1",
    forcePathStyle: process.env.S3_FORCE_PATH_STYLE !== "false",
    credentials: {
      accessKeyId: requireEnv("S3_ACCESS_KEY_ID"),
      secretAccessKey: requireEnv("S3_SECRET_ACCESS_KEY"),
    },
  });

  const summary =
    options.direction === "up"
      ? await uploadLocalFiles(s3, bucket, options.dryRun)
      : await downloadBucketObjects(s3, bucket, options.dryRun);

  printSummary(summary, options, bucket);
}

main().catch((error: unknown) => {
  console.error(`Media sync failed: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
});
