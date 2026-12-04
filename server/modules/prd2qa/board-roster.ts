import type { Prisma } from '@prisma/client';
import { PRD2QA_PROJECT_KEY } from './prd2qa.constants';

/**
 * Queues every change that can add or take away a board admin on the board's
 * one fixed row, the post code counter, so two at once cannot both count the
 * admins before either has changed them. It must be the transaction's first
 * statement: the reads after it then see what the one holding the lock
 * before committed. The row must exist (see `ensureBoardCounterRow`).
 */
export async function lockBoardRoster(
  tx: Pick<Prisma.TransactionClient, '$queryRaw'>,
): Promise<void> {
  await tx.$queryRaw`
    SELECT project_key
    FROM prd2qa_code_sequence
    WHERE project_key = ${PRD2QA_PROJECT_KEY}
    FOR UPDATE
  `;
}

/**
 * Puts back the counter row the migration makes, should it be gone. Call it
 * on its own, outside the transaction that locks the row: two lockers that
 * both found it missing would each insert it and deadlock.
 */
export async function ensureBoardCounterRow(
  client: Pick<Prisma.TransactionClient, 'prd2qaCodeSequence'>,
): Promise<void> {
  await client.prd2qaCodeSequence.createMany({
    data: [{ projectKey: PRD2QA_PROJECT_KEY, lastNumber: 0 }],
    skipDuplicates: true,
  });
}
