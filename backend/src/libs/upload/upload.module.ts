import { Module } from "@nestjs/common";
import { S3ImageStorage } from "./s3-image-storage.service.ts";
import { s3ClientProvider } from "./s3-client.provider.ts";
import { IMAGE_STORAGE } from "./upload.constant.ts";

@Module({
  providers: [
    s3ClientProvider,
    S3ImageStorage,
    { provide: IMAGE_STORAGE, useExisting: S3ImageStorage },
  ],
  exports: [IMAGE_STORAGE],
})
export class UploadModule {}
