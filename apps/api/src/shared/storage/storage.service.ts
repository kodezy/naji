import type { Readable } from "node:stream";

import {
  CreateBucketCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { Upload } from "@aws-sdk/lib-storage";
import { Inject, Injectable, type OnModuleDestroy, type OnModuleInit } from "@nestjs/common";

import { APP_CONFIG, type AppConfig } from "../config/config.js";

const PART_BYTES = 8 * 1024 * 1024;
const PARALLEL_PARTS = 2;

export type StoredStream = { body: Readable; byteSize: number };

@Injectable()
export class StorageService implements OnModuleInit, OnModuleDestroy {
  private readonly client: S3Client;

  constructor(@Inject(APP_CONFIG) private readonly config: AppConfig) {
    this.client = new S3Client({
      region: config.s3.region,
      credentials: {
        accessKeyId: config.s3.accessKeyId,
        secretAccessKey: config.s3.secretAccessKey,
      },
      forcePathStyle: config.s3.forcePathStyle,
      requestChecksumCalculation: "WHEN_REQUIRED",
      responseChecksumValidation: "WHEN_REQUIRED",
      ...(config.s3.endpoint === undefined ? {} : { endpoint: config.s3.endpoint }),
    });
  }

  async onModuleInit(): Promise<void> {
    if (this.config.nodeEnv === "production" || this.config.s3.endpoint === undefined) {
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

  async putStream(bucket: string, key: string, body: Readable, contentType: string): Promise<number> {
    let byteSize = 0;
    const upload = new Upload({
      client: this.client,
      params: { Bucket: bucket, Key: key, Body: body, ContentType: contentType },
      partSize: PART_BYTES,
      queueSize: PARALLEL_PARTS,
    });

    upload.on("httpUploadProgress", ({ loaded = 0 }) => {
      byteSize = Math.max(byteSize, loaded);
    });

    try {
      await upload.done();

      return byteSize;
    } finally {
      body.destroy();
    }
  }

  async getStream(bucket: string, key: string): Promise<StoredStream> {
    const { Body, ContentLength } = await this.client.send(new GetObjectCommand({ Bucket: bucket, Key: key }));

    if (Body === undefined || ContentLength === undefined) {
      throw new Error(`Object ${bucket}/${key} has no body`);
    }

    return { body: Body as Readable, byteSize: ContentLength };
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

export function isMissingObject(error: unknown): boolean {
  return error instanceof Error && error.name === "NoSuchKey";
}

function isBucketAlreadyPresent(error: unknown): boolean {
  return error instanceof Error && (error.name === "BucketAlreadyOwnedByYou" || error.name === "BucketAlreadyExists");
}
