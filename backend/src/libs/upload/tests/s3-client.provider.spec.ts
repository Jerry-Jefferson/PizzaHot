import { describe, it, expect } from "@jest/globals";
import type { ConfigService } from "@nestjs/config";
import { createS3Client } from "../s3-client.provider.ts";

const config = (values: Record<string, string>): ConfigService =>
  ({
    get: (key: string) => values[key],
    getOrThrow: (key: string) => {
      if (values[key] === undefined) throw new Error(`Missing ${key}`);
      return values[key];
    },
  }) as unknown as ConfigService;

const REQUIRED = {
  S3_ENDPOINT: "http://seaweedfs:8333",
  S3_ACCESS_KEY_ID: "dev-access-key",
  S3_SECRET_ACCESS_KEY: "dev-secret-key",
};

describe("createS3Client", () => {
  it("points the client at the configured endpoint with the configured credentials", async () => {
    const client = createS3Client(config({ ...REQUIRED, S3_REGION: "eu-central-1" }));

    const endpoint = await client.config.endpoint?.();
    expect(endpoint).toMatchObject({ hostname: "seaweedfs", port: 8333, protocol: "http:" });
    await expect(client.config.region()).resolves.toBe("eu-central-1");
    await expect(client.config.credentials()).resolves.toMatchObject({
      accessKeyId: "dev-access-key",
      secretAccessKey: "dev-secret-key",
    });
  });

  it("defaults to us-east-1 and path-style addressing", async () => {
    const client = createS3Client(config(REQUIRED));

    await expect(client.config.region()).resolves.toBe("us-east-1");
    expect(client.config.forcePathStyle).toBe(true);
  });

  it("switches path-style addressing off when configured as false", () => {
    const client = createS3Client(config({ ...REQUIRED, S3_FORCE_PATH_STYLE: "false" }));

    expect(client.config.forcePathStyle).toBe(false);
  });

  it.each(Object.keys(REQUIRED))("throws when %s is missing", (key) => {
    const values: Record<string, string> = { ...REQUIRED };
    delete values[key];

    expect(() => createS3Client(config(values))).toThrow(`Missing ${key}`);
  });
});
