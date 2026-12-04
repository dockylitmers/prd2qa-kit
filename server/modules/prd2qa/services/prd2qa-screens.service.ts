import {
  BadRequestException,
  ConflictException,
  Injectable,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../host';
import { recordActivity } from '../activity';
import type { BoardPerson } from '../guards/prd2qa-auth.guard';
import {
  PERSON_REF_SELECT,
  type PersonRefResponse,
  toPersonRef,
} from '../person-ref';
import { CURRENT_ROUND, type ScreenStatus } from '../prd2qa.constants';

export type ScreenStatusResponse = {
  screenId: string;
  status: string;
  by: PersonRefResponse;
  at: Date;
};

export type ScreenStatusChangeResponse = {
  from: string | null;
  to: string;
  by: PersonRefResponse;
  at: Date;
};

/**
 * Screen statuses set on the board, with a record of every change. A screen
 * is done only when the client passed every test case the screen lists (the
 * board sends their IDs, since the cases live in the content files) and no
 * bug on it is open.
 */
@Injectable()
export class Prd2qaScreensService {
  constructor(private readonly prisma: PrismaService) {}

  async listStatuses(): Promise<ScreenStatusResponse[]> {
    const rows = await this.prisma.prd2qaScreenStatus.findMany({
      orderBy: { screenId: 'asc' },
      include: { updatedBy: { select: PERSON_REF_SELECT } },
    });
    return rows.map((row) => ({
      screenId: row.screenId,
      status: row.status,
      by: toPersonRef(row.updatedBy),
      at: row.updatedAt,
    }));
  }

  async history(screenId: string): Promise<ScreenStatusChangeResponse[]> {
    const changes = await this.prisma.prd2qaScreenStatusChange.findMany({
      where: { screenId },
      orderBy: { changeId: 'desc' },
      include: { changedBy: { select: PERSON_REF_SELECT } },
    });
    return changes.map((change) => ({
      from: change.fromStatus,
      to: change.toStatus,
      by: toPersonRef(change.changedBy),
      at: change.changedAt,
    }));
  }

  async setStatus(
    actor: BoardPerson,
    screenId: string,
    input: { status: ScreenStatus; tcIds?: string[] },
    ipAddress?: string,
    now = new Date(),
  ): Promise<ScreenStatusResponse> {
    if (input.status === 'done' && !input.tcIds) {
      throw new BadRequestException(
        "Send the screen's test case IDs (tcIds) to mark it done",
      );
    }

    return this.prisma.$transaction(async (tx) => {
      if (input.status === 'done') {
        await assertDone(tx, screenId, input.tcIds ?? []);
      }
      const current = await tx.prd2qaScreenStatus.findUnique({
        where: { screenId },
        include: { updatedBy: { select: PERSON_REF_SELECT } },
      });
      if (current?.status === input.status) {
        return {
          screenId,
          status: current.status,
          by: toPersonRef(current.updatedBy),
          at: current.updatedAt,
        };
      }

      await tx.prd2qaScreenStatus.upsert({
        where: { screenId },
        create: {
          screenId,
          status: input.status,
          updatedById: actor.personId,
          updatedAt: now,
        },
        update: {
          status: input.status,
          updatedById: actor.personId,
          updatedAt: now,
        },
      });
      await tx.prd2qaScreenStatusChange.create({
        data: {
          screenId,
          fromStatus: current?.status ?? null,
          toStatus: input.status,
          changedById: actor.personId,
          changedAt: now,
        },
      });
      await recordActivity(tx, {
        actorId: actor.personId,
        action: 'screen.status_changed',
        target: `screen:${screenId}`,
        data: { from: current?.status ?? null, to: input.status },
        ipAddress,
      });

      return {
        screenId,
        status: input.status,
        by: toPersonRef(actor),
        at: now,
      };
    });
  }
}

/**
 * Refuses done while a listed test case lacks the client's pass in this
 * round or a bug on the screen is open. A screen that lists no test cases
 * needs only the second.
 */
async function assertDone(
  tx: Pick<Prisma.TransactionClient, 'prd2qaTcCheck' | 'prd2qaPost'>,
  screenId: string,
  tcIds: string[],
): Promise<void> {
  const wanted = [...new Set(tcIds)];

  const [passed, openBugs] = await Promise.all([
    wanted.length === 0
      ? Promise.resolve([])
      : tx.prd2qaTcCheck.findMany({
          where: {
            round: CURRENT_ROUND,
            screenId,
            role: 'client',
            result: 'pass',
            tcId: { in: wanted },
          },
          select: { tcId: true },
        }),
    tx.prd2qaPost.findMany({
      where: { screenId, type: 'bug', status: { not: 'closed' } },
      orderBy: { postId: 'asc' },
      select: { code: true },
    }),
  ]);

  const passedIds = new Set(passed.map((check) => check.tcId));
  const notPassed = wanted.filter((tcId) => !passedIds.has(tcId));
  if (notPassed.length === 0 && openBugs.length === 0) return;

  const reasons = [
    notPassed.length > 0
      ? `test cases the client has not passed: ${notPassed.join(', ')}`
      : null,
    openBugs.length > 0
      ? `open bugs: ${openBugs.map((post) => post.code).join(', ')}`
      : null,
  ].filter(Boolean);
  throw new ConflictException({
    code: 'PRD2QA_SCREEN_NOT_DONE',
    message: `This screen cannot be done yet — ${reasons.join('; ')}`,
  });
}
