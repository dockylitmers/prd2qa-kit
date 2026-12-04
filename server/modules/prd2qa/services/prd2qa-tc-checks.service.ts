import { ForbiddenException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../host';
import { recordActivity } from '../activity';
import type { BoardPerson } from '../guards/prd2qa-auth.guard';
import {
  PERSON_REF_SELECT,
  type PersonRefResponse,
  toPersonRef,
} from '../person-ref';
import {
  CURRENT_ROUND,
  type TcCheckResult,
  type TcCheckRole,
} from '../prd2qa.constants';

export type TcCheckResponse = {
  tcId: string;
  role: string;
  result: string;
  by: PersonRefResponse;
  at: Date;
  /** The post written about this failure, e.g. `PS-12`. */
  postCode: string | null;
};

const CHECK_INCLUDE = {
  checkedBy: { select: PERSON_REF_SELECT },
  post: { select: { code: true } },
} as const;

type CheckRow = Prisma.Prd2qaTcCheckGetPayload<{
  include: typeof CHECK_INCLUDE;
}>;

function toCheck(row: CheckRow): TcCheckResponse {
  return {
    tcId: row.tcId,
    role: row.role,
    result: row.result,
    by: toPersonRef(row.checkedBy),
    at: row.checkedAt,
    postCode: row.post?.code ?? null,
  };
}

/** Developers check as dev and clients as client; an admin as either. */
export function canCheckAs(actor: BoardPerson, role: TcCheckRole): boolean {
  return actor.role === 'admin' || actor.role === role;
}

/**
 * Test case results for the current round, the developer's and the client's
 * apart. Each keeps who set it and when; clearing removes it.
 */
@Injectable()
export class Prd2qaTcChecksService {
  constructor(private readonly prisma: PrismaService) {}

  async list(screenId: string): Promise<TcCheckResponse[]> {
    const rows = await this.prisma.prd2qaTcCheck.findMany({
      where: { round: CURRENT_ROUND, screenId },
      orderBy: [{ tcId: 'asc' }, { role: 'asc' }],
      include: CHECK_INCLUDE,
    });
    return rows.map(toCheck);
  }

  async set(
    actor: BoardPerson,
    tcId: string,
    input: { screenId: string; role: TcCheckRole; result: TcCheckResult },
    ipAddress?: string,
    now = new Date(),
  ): Promise<TcCheckResponse | null> {
    if (!canCheckAs(actor, input.role)) {
      throw new ForbiddenException(
        `Only a ${input.role} or an admin can check as ${input.role}`,
      );
    }
    const key = {
      round: CURRENT_ROUND,
      screenId: input.screenId,
      tcId,
      role: input.role,
    };

    return this.prisma.$transaction(async (tx) => {
      const activity = {
        actorId: actor.personId,
        action: 'tc.checked',
        target: `tc:${input.screenId}/${tcId}`,
        data: { role: input.role, result: input.result },
        ipAddress,
      };

      if (input.result === 'clear') {
        await tx.prd2qaTcCheck.deleteMany({ where: key });
        await recordActivity(tx, activity);
        return null;
      }

      const current = await tx.prd2qaTcCheck.findUnique({
        where: { round_screenId_tcId_role: key },
        select: { result: true },
      });
      // A new failure waits for its own post; a pass keeps the old one's.
      const startsFailure =
        input.result === 'fail' && current?.result !== 'fail';
      const upsert = () =>
        tx.prd2qaTcCheck.upsert({
          where: { round_screenId_tcId_role: key },
          create: {
            ...key,
            result: input.result,
            checkedById: actor.personId,
            checkedAt: now,
          },
          update: {
            result: input.result,
            checkedById: actor.personId,
            checkedAt: now,
            ...(startsFailure ? { postId: null } : {}),
          },
          include: CHECK_INCLUDE,
        });
      let row: CheckRow;
      try {
        row = await upsert();
      } catch (error) {
        // Two first checks at once: the other one made the row, so update it.
        if (
          !(error instanceof Prisma.PrismaClientKnownRequestError) ||
          error.code !== 'P2002'
        ) {
          throw error;
        }
        row = await upsert();
      }
      await recordActivity(tx, activity);
      return toCheck(row);
    });
  }
}
