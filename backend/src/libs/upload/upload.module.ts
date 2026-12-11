import { Module } from "@nestjs/common";
import { S3FileStorage } from "./s3-file-storage.service.ts";
import { s3ClientProvider } from "./s3-client.provider.ts";
import { FILE_STORAGE } from "./upload.constant.ts";

@Module({
  providers: [
    s3ClientProvider,
    S3FileStorage,
    { provide: FILE_STORAGE, useExisting: S3FileStorage },
  ],
  exports: [FILE_STORAGE],
})
export class UploadModule {}
