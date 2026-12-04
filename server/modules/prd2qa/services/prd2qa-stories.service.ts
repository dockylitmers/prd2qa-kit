import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../host';
import { recordActivity } from '../activity';
import type { BoardPerson } from '../guards/prd2qa-auth.guard';
import {
  PERSON_REF_SELECT,
  type PersonRefResponse,
  toPersonRef,
} from '../person-ref';

export type StoryResponse = {
  id: string;
  area: string;
  /** The content file story this row changes; null for a board story. */
  baseId: string | null;
  /** Null on a content story's row keeps the file's titles. */
  titleKo: string | null;
  titleEn: string | null;
  /** Null on a content story's row keeps the file's steps. */
  steps: string[] | null;
  /** Null keeps the default place: the file's order, or last. */
  position: number | null;
  deleted: boolean;
  createdBy: PersonRefResponse;
  createdAt: Date;
  by: PersonRefResponse;
  at: Date;
};

export type CreateStoryInput = {
  area: string;
  baseId?: string;
  deleted?: boolean;
  titleKo?: string;
  titleEn?: string | null;
  steps?: string[];
  position?: number;
};

export type UpdateStoryInput = {
  titleKo?: string;
  titleEn?: string | null;
  steps?: string[];
  position?: number;
};

export type OrderStoriesInput = {
  area: string;
  items: { id?: string; baseId?: string; position: number }[];
};

const STORY_INCLUDE = {
  createdBy: { select: PERSON_REF_SELECT },
  updatedBy: { select: PERSON_REF_SELECT },
} as const;

type StoryRow = Prisma.Prd2qaStoryGetPayload<{
  include: typeof STORY_INCLUDE;
}>;

function toSteps(value: Prisma.JsonValue | null): string[] | null {
  return Array.isArray(value) && value.every((step) => typeof step === 'string')
    ? value
    : null;
}

function toStory(row: StoryRow): StoryResponse {
  return {
    id: row.storyId.toString(),
    area: row.area,
    baseId: row.baseId,
    titleKo: row.titleKo,
    titleEn: row.titleEn,
    steps: toSteps(row.steps),
    position: row.position,
    deleted: row.deleted,
    createdBy: toPersonRef(row.createdBy),
    createdAt: row.createdAt,
    by: toPersonRef(row.updatedBy),
    at: row.updatedAt,
  };
}

function storyNotFound() {
  return new NotFoundException({
    code: 'PRD2QA_STORY_NOT_FOUND',
    message: 'This story is no longer on the board',
  });
}

/**
 * A write the database refused, as the board answers it: a row gone in the
 * meantime (P2025) is 404; two writes on one story at once (P2002 on a
 * content story's one row, P2034 a write conflict or deadlock) are 409, to
 * try again. Anything else stays as it is.
 */
function storyWriteError(error: unknown): unknown {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError)) return error;
  if (error.code === 'P2025') return storyNotFound();
  if (error.code === 'P2002' || error.code === 'P2034') {
    return new ConflictException({
      code: 'PRD2QA_STORY_BUSY',
      message: 'Someone changed this story at the same time; try again',
    });
  }
  return error;
}

/** Content stories by `area/baseId`, board stories by row ID. */
function targetOf(row: {
  storyId: bigint;
  area: string;
  baseId: string | null;
}) {
  return row.baseId
    ? `story:${row.area}/${row.baseId}`
    : `story:${row.storyId.toString()}`;
}

/**
 * The storyboard's key user stories as the board changes them. The stories
 * in the content file stay the default and the board knows nothing of them
 * beyond their IDs: a row with baseId changes, moves or hides one of them,
 * and a row without one is a story added on the board. Anyone signed in may
 * change them; every change is recorded with who made it.
 */
@Injectable()
export class Prd2qaStoriesService {
  constructor(private readonly prisma: PrismaService) {}

  async list(area?: string): Promise<StoryResponse[]> {
    const rows = await this.prisma.prd2qaStory.findMany({
      where: area ? { area } : undefined,
      orderBy: [{ area: 'asc' }, { position: 'asc' }, { storyId: 'asc' }],
      include: STORY_INCLUDE,
    });
    return rows.map(toStory);
  }

  /**
   * Adds a story, or with baseId changes (or, deleted, hides) a content
   * story: the same content story always lands on its one row.
   */
  async create(
    actor: BoardPerson,
    input: CreateStoryInput,
    ipAddress?: string,
  ): Promise<StoryResponse> {
    if (input.deleted && !input.baseId) {
      throw new BadRequestException(
        'deleted needs baseId; a board story is deleted by its ID',
      );
    }
    if (!input.deleted && (!input.titleKo || !input.steps)) {
      throw new BadRequestException('A story needs titleKo and steps');
    }

    return this.write(async (tx) => {
      const row = input.baseId
        ? await this.writeContentStory(tx, actor, {
            ...input,
            baseId: input.baseId,
          })
        : await tx.prd2qaStory.create({
            data: {
              area: input.area,
              titleKo: input.titleKo,
              titleEn: input.titleEn ?? null,
              steps: input.steps,
              position: input.position ?? null,
              createdById: actor.personId,
              updatedById: actor.personId,
            },
            include: STORY_INCLUDE,
          });

      await recordActivity(tx, {
        actorId: actor.personId,
        action: input.deleted
          ? 'story.deleted'
          : input.baseId
            ? 'story.changed'
            : 'story.added',
        target: targetOf(row),
        data: input.deleted
          ? undefined
          : { title: input.titleKo ?? null, steps: input.steps ?? [] },
        ipAddress,
      });
      return toStory(row);
    });
  }

  async update(
    actor: BoardPerson,
    storyId: bigint,
    input: UpdateStoryInput,
    ipAddress?: string,
  ): Promise<StoryResponse> {
    return this.write(async (tx) => {
      const current = await tx.prd2qaStory.findUnique({
        where: { storyId },
        include: STORY_INCLUDE,
      });
      if (!current || current.deleted) throw storyNotFound();

      // The two titles change together, so an empty English one shows the
      // Korean title rather than the content file's English one.
      const data: Prisma.Prd2qaStoryUncheckedUpdateInput = {
        ...(input.titleKo !== undefined
          ? { titleKo: input.titleKo, titleEn: input.titleEn ?? null }
          : {}),
        ...(input.steps !== undefined ? { steps: input.steps } : {}),
        ...(input.position !== undefined ? { position: input.position } : {}),
      };
      const fields = Object.keys(data);
      if (fields.length === 0) return toStory(current);

      const row = await tx.prd2qaStory.update({
        where: { storyId },
        data: { ...data, updatedById: actor.personId },
        include: STORY_INCLUDE,
      });
      await recordActivity(tx, {
        actorId: actor.personId,
        action: 'story.changed',
        target: targetOf(row),
        data: { fields },
        ipAddress,
      });
      return toStory(row);
    });
  }

  /**
   * A board story's row goes; a content story's row stays, marked deleted,
   * so the file's story stays off the board.
   */
  async remove(
    actor: BoardPerson,
    storyId: bigint,
    ipAddress?: string,
  ): Promise<null> {
    await this.write(async (tx) => {
      const current = await tx.prd2qaStory.findUnique({ where: { storyId } });
      if (!current || current.deleted) throw storyNotFound();

      if (current.baseId) {
        await tx.prd2qaStory.update({
          where: { storyId },
          data: { deleted: true, updatedById: actor.personId },
        });
      } else {
        await tx.prd2qaStory.delete({ where: { storyId } });
      }
      await recordActivity(tx, {
        actorId: actor.personId,
        action: 'story.deleted',
        target: targetOf(current),
        data: current.baseId ? undefined : { title: current.titleKo },
        ipAddress,
      });
    });
    return null;
  }

  /**
   * Moves several stories at once. A content story with no row yet gets
   * one that holds only its position.
   */
  async reorder(
    actor: BoardPerson,
    input: OrderStoriesInput,
    ipAddress?: string,
  ): Promise<StoryResponse[]> {
    const rowItems: { storyId: bigint; position: number }[] = [];
    const baseItems: { baseId: string; position: number }[] = [];
    for (const { id, baseId, position } of input.items) {
      if (id && !baseId) rowItems.push({ storyId: BigInt(id), position });
      else if (baseId && !id) baseItems.push({ baseId, position });
      else {
        throw new BadRequestException(
          'Each item names a story by id or by baseId, not both',
        );
      }
    }
    const keys = [
      ...rowItems.map((item) => `id:${item.storyId}`),
      ...baseItems.map((item) => `base:${item.baseId}`),
    ];
    if (new Set(keys).size !== keys.length) {
      throw new BadRequestException('Each story may appear once');
    }

    await this.write(async (tx) => {
      if (rowItems.length > 0) {
        const found = await tx.prd2qaStory.count({
          where: {
            storyId: { in: rowItems.map((item) => item.storyId) },
            area: input.area,
            deleted: false,
          },
        });
        if (found !== rowItems.length) throw storyNotFound();
      }
      for (const item of rowItems) {
        await tx.prd2qaStory.update({
          where: { storyId: item.storyId },
          data: { position: item.position, updatedById: actor.personId },
        });
      }
      for (const item of baseItems) {
        await tx.prd2qaStory.upsert({
          where: {
            area_baseId: { area: input.area, baseId: item.baseId },
          },
          create: {
            area: input.area,
            baseId: item.baseId,
            position: item.position,
            createdById: actor.personId,
            updatedById: actor.personId,
          },
          update: { position: item.position, updatedById: actor.personId },
        });
      }
      await recordActivity(tx, {
        actorId: actor.personId,
        action: 'story.reordered',
        target: `area:${input.area}`,
        data: { count: input.items.length },
        ipAddress,
      });
    });
    return this.list(input.area);
  }

  /** Runs a story write in one transaction, answering refusals as above. */
  private async write<T>(
    work: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    try {
      return await this.prisma.$transaction(work);
    } catch (error) {
      throw storyWriteError(error);
    }
  }

  /**
   * The one row of a content story: made on first change, changed after.
   * A change brings a deleted content story back.
   */
  private writeContentStory(
    tx: Prisma.TransactionClient,
    actor: BoardPerson,
    input: CreateStoryInput & { baseId: string },
  ): Promise<StoryRow> {
    const values = input.deleted
      ? { deleted: true }
      : {
          titleKo: input.titleKo,
          titleEn: input.titleEn ?? null,
          steps: input.steps,
          ...(input.position !== undefined ? { position: input.position } : {}),
          deleted: false,
        };
    return tx.prd2qaStory.upsert({
      where: { area_baseId: { area: input.area, baseId: input.baseId } },
      create: {
        area: input.area,
        baseId: input.baseId,
        ...values,
        createdById: actor.personId,
        updatedById: actor.personId,
      },
      update: { ...values, updatedById: actor.personId },
      include: STORY_INCLUDE,
    });
  }
}
