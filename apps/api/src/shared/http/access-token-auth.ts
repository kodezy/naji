import type { ExecutionContext } from "@nestjs/common";
import type { Reflector } from "@nestjs/core";

export const ACCESS_TOKEN_AUTH_KEY = "naji:access-token-auth";

export function usesAccessTokenAuth(reflector: Reflector, context: ExecutionContext): boolean {
  return (
    reflector.getAllAndOverride<boolean | undefined>(ACCESS_TOKEN_AUTH_KEY, [
      context.getHandler(),
      context.getClass(),
    ]) === true
  );
}
