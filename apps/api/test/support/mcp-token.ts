import { createPrivateKey, generateKeyPairSync, type KeyObject, sign } from "node:crypto";

import type { INestApplication } from "@nestjs/common";
import { symmetricDecrypt } from "better-auth/crypto";

import { PrismaService } from "../../src/shared/prisma/prisma.service.js";
import { loadTestConfig } from "./http.js";

type Parts = { header: Record<string, unknown>; claims: Record<string, unknown> };

export function decodeToken(token: string): Parts {
  const [header = "", claims = ""] = token.split(".");

  return {
    header: JSON.parse(Buffer.from(header, "base64url").toString("utf8")),
    claims: JSON.parse(Buffer.from(claims, "base64url").toString("utf8")),
  };
}

export async function resign(
  app: INestApplication,
  token: string,
  changes: { header?: Record<string, unknown>; claims?: Record<string, unknown> },
  foreignKey = false,
): Promise<string> {
  const original = decodeToken(token);
  const header = { ...original.header, ...changes.header };
  const claims = { ...original.claims, ...changes.claims };
  const signingInput = `${encode(header)}.${encode(claims)}`;
  const key = foreignKey ? generateKeyPairSync("ed25519").privateKey : await serverKey(app, String(header.kid));
  const signature = sign(header.alg === "EdDSA" ? null : "sha256", Buffer.from(signingInput), key);

  return `${signingInput}.${signature.toString("base64url")}`;
}

async function serverKey(app: INestApplication, kid: string): Promise<KeyObject> {
  const row = await app.get(PrismaService).jwks.findUniqueOrThrow({ where: { id: kid } });
  const decrypted = await symmetricDecrypt({
    key: loadTestConfig().authSecret,
    data: JSON.parse(row.privateKey) as string,
  });

  return createPrivateKey({ key: JSON.parse(decrypted), format: "jwk" });
}

function encode(value: unknown): string {
  return Buffer.from(JSON.stringify(value)).toString("base64url");
}
