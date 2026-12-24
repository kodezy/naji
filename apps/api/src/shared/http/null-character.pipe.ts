import { type ArgumentMetadata, Injectable, type PipeTransform } from "@nestjs/common";

import { notFound } from "./app-error.js";

@Injectable()
export class NullCharacterPipe implements PipeTransform {
  transform(value: unknown, { type }: ArgumentMetadata): unknown {
    if (type === "param" && typeof value === "string" && value.includes("\0")) {
      throw notFound();
    }

    return value;
  }
}
