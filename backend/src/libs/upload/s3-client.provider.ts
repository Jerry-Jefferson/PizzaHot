import type { Provider } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { S3Client } from "@aws-sdk/client-s3";
import { S3_CLIENT } from "./upload.constant.ts";

export function createS3Client(config: ConfigService): S3Client {
  return new S3Client({
    endpoint: config.getOrThrow<string>("S3_ENDPOINT"),
    region: config.get<string>("S3_REGION") ?? "us-east-1",
    forcePathStyle: config.get<string>("S3_FORCE_PATH_STYLE") !== "false",
    credentials: {
      accessKeyId: config.getOrThrow<string>("S3_ACCESS_KEY_ID"),
      secretAccessKey: config.getOrThrow<string>("S3_SECRET_ACCESS_KEY"),
    },
  });
}

export const s3ClientProvider: Provider = {
  provide: S3_CLIENT,
  inject: [ConfigService],
  useFactory: createS3Client,
};
