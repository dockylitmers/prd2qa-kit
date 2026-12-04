import type { Prisma } from '@prisma/client';
import { recordActivity } from '../activity';

// One address: no spaces, one @, a dot in the domain.
const EMAIL_ADDRESS = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type BoardAdminSeedClient = Pick<
  Prisma.TransactionClient,
  'prd2qaPerson' | 'prd2qaActivity'
>;

export type BoardAdminSeedResult = { personId: bigint; created: boolean };

/** Reads `--email <address>` and `--name <name>` (name defaults to pm). */
export function readSeedArgs(argv: string[]): { email: string; name: string } {
  const value = (flag: string) => {
    const index = argv.indexOf(flag);
    return index >= 0 ? argv[index + 1]?.trim() : undefined;
  };
  const email = value('--email')?.toLowerCase() ?? '';
  const name = value('--name') || 'pm';

  if (!EMAIL_ADDRESS.test(email)) {
    throw new Error(
      'Usage: seed-prd2qa-admin --email <address> [--name <name>]',
    );
  }
  if (name.length > 60) {
    throw new Error('--name must be at most 60 characters');
  }
  return { email, name };
}

/**
 * Makes the address an active board admin: creates the person, or turns an
 * existing one into an active admin. The address comes from whoever runs it
 * and is never kept in code.
 */
export async function seedBoardAdmin(
  client: BoardAdminSeedClient,
  input: { email: string; name: string },
): Promise<BoardAdminSeedResult> {
  const existing = await client.prd2qaPerson.findUnique({
    where: { email: input.email },
    select: { personId: true },
  });

  const person = existing
    ? await client.prd2qaPerson.update({
        where: { personId: existing.personId },
        data: { role: 'admin', deactivatedAt: null, name: input.name },
        select: { personId: true },
      })
    : await client.prd2qaPerson.create({
        data: { email: input.email, name: input.name, role: 'admin' },
        select: { personId: true },
      });

  await recordActivity(client, {
    actorId: null,
    action: 'person.admin_seeded',
    target: `person:${person.personId}`,
    data: { created: !existing },
  });
  return { personId: person.personId, created: !existing };
}
