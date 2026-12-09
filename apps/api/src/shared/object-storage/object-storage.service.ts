import {
  CreateBucketCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { Inject, Injectable, type OnModuleDestroy, type OnModuleInit } from "@nestjs/common";

import { APP_CONFIG, type AppConfig } from "../../app/config.js";

@Injectable()
export class ObjectStorageService implements OnModuleInit, OnModuleDestroy {
  private readonly client: S3Client;

  constructor(@Inject(APP_CONFIG) private readonly config: AppConfig) {
    this.client = new S3Client({
      region: config.s3.region,
      credentials: {
        accessKeyId: config.s3.accessKeyId,
        secretAccessKey: config.s3.secretAccessKey,
      },
      forcePathStyle: config.s3.forcePathStyle,
      ...(config.s3.endpoint === undefined ? {} : { endpoint: config.s3.endpoint }),
    });
  }

  async onModuleInit(): Promise<void> {
    if (process.env.VITEST === "true") {
      const testBucket = process.env.TEST_S3_BUCKET;

      if (!testBucket || testBucket === this.config.s3.bucket) {
        throw new Error("TEST_S3_BUCKET is required and must not equal S3_BUCKET");
      }

      await this.ensureBucket(testBucket);
      return;
    }

    if (process.env.NODE_ENV === "production" || this.config.s3.endpoint === undefined) {
      return;
    }

    await this.ensureBucket(this.config.s3.bucket);
  }

  async onModuleDestroy(): Promise<void> {
    this.client.destroy();
  }

  async put(bucket: string, key: string, body: Uint8Array, contentType: string): Promise<void> {
    await this.client.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        Body: body,
        ContentType: contentType,
      }),
    );
  }

  async get(bucket: string, key: string): Promise<Uint8Array> {
    const response = await this.client.send(
      new GetObjectCommand({
        Bucket: bucket,
        Key: key,
      }),
    );

    if (response.Body === undefined) {
      throw new Error(`Object ${bucket}/${key} has no body`);
    }

    return response.Body.transformToByteArray();
  }

  async delete(bucket: string, key: string): Promise<void> {
    await this.client.send(
      new DeleteObjectCommand({
        Bucket: bucket,
        Key: key,
      }),
    );
  }

  async ensureBucket(bucket: string): Promise<void> {
    try {
      await this.client.send(new CreateBucketCommand({ Bucket: bucket }));
    } catch (error: unknown) {
      if (isBucketAlreadyPresent(error)) {
        return;
      }

      throw error;
    }
  }
}

function isBucketAlreadyPresent(error: unknown): boolean {
  return error instanceof Error && (error.name === "BucketAlreadyOwnedByYou" || error.name === "BucketAlreadyExists");
}
