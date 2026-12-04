/**
 * Makes the first QA board admin in the database in DATABASE_URL:
 *
 *   bun src/modules/prd2qa/seeds/seed-prd2qa-admin.ts --email <address> [--name pm]
 *   node dist/modules/prd2qa/seeds/seed-prd2qa-admin.js --email <address> [--name pm]
 *
 * Running it again for the same address keeps one person and makes sure they
 * are an active admin.
 */
import { PrismaClient } from '@prisma/client';
import { readSeedArgs, seedBoardAdmin } from './board-admin-seed';

async function main(): Promise<void> {
  const input = readSeedArgs(process.argv.slice(2));
  const prisma = new PrismaClient();
  try {
    const result = await prisma.$transaction((tx) => seedBoardAdmin(tx, input));
    console.log(
      `${result.created ? 'Created' : 'Updated'} board admin ${result.personId}.`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
