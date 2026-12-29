import { type ExecutionContext, SetMetadata } from "@nestjs/common";
import type { Reflector } from "@nestjs/core";

const PUBLIC_ACCESS_KEY = "naji:public-access";

export const Public = () => SetMetadata(PUBLIC_ACCESS_KEY, true);

export function isPublic(reflector: Reflector, context: ExecutionContext): boolean {
  return (
    reflector.getAllAndOverride<boolean | undefined>(PUBLIC_ACCESS_KEY, [context.getHandler(), context.getClass()]) ===
    true
  );
}
