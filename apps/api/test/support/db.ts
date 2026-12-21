import type { PrismaClient } from "@naji/database";

const KEPT_TABLES = ["_prisma_migrations", "jwks", "oauthResource"];

export async function resetDatabase(prisma: PrismaClient): Promise<void> {
  const tables = await prisma.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> ALL(${KEPT_TABLES})
  `;

  if (tables.length === 0) {
    return;
  }

  const names = tables.map(({ tablename }) => `"public"."${tablename}"`).join(", ");

  await prisma.$executeRawUnsafe(`TRUNCATE TABLE ${names} RESTART IDENTITY CASCADE`);
}
