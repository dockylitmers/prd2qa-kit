import type { Prisma } from '@prisma/client';

export type BoardActivity = {
  actorId: bigint | null;
  /** What was done, e.g. `post.created`, `person.login_code_viewed`. */
  action: string;
  /** What it was done to, e.g. `post:PS-12`, `screen:home`. */
  target?: string;
  data?: Prisma.InputJsonValue;
  ipAddress?: string;
};

/**
 * Records a board write in the board's own activity log, in the transaction
 * that makes it. Codes, tokens and email addresses never go in.
 */
export async function recordActivity(
  client: Pick<Prisma.TransactionClient, 'prd2qaActivity'>,
  activity: BoardActivity,
): Promise<void> {
  await client.prd2qaActivity.create({
    data: {
      actorId: activity.actorId,
      action: activity.action,
      target: activity.target?.slice(0, 120),
      data: activity.data,
      ipAddress: activity.ipAddress?.slice(0, 45),
    },
  });
}
