import { BadRequestException, Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../host';
import { recordActivity } from '../activity';
import type { BoardPerson } from '../guards/prd2qa-auth.guard';
import { mentionedPersonIds, snippetOf } from '../mentions';
import {
  PERSON_REF_SELECT,
  type PersonRefResponse,
  toPersonRef,
} from '../person-ref';
import {
  MENTION_ALL,
  NOTIFICATION_PAGE_DEFAULT,
  type NotificationKind,
} from '../prd2qa.constants';

export type NotificationResponse = {
  id: string;
  kind: NotificationKind;
  /** Mentioned only as one of everyone, not by name. */
  all: boolean;
  postCode: string;
  postTitle: string;
  /** The comment the mention is in; null for the post's own text. */
  commentId: string | null;
  actor: PersonRefResponse;
  /** The start of the comment, or of the post's text. */
  snippet: string;
  createdAt: Date;
  readAt: Date | null;
};

export type ListNotificationsQuery = {
  limit?: number;
  /** A notification ID: only older ones. */
  before?: string;
};

export type ReadNotificationsInput = { ids?: string[]; all?: boolean };

const NOTIFICATION_INCLUDE = {
  actor: { select: PERSON_REF_SELECT },
  post: {
    select: {
      code: true,
      title: true,
      body: true,
      steps: true,
      expected: true,
      actual: true,
    },
  },
  comment: { select: { text: true } },
} satisfies Prisma.Prd2qaNotificationInclude;

type NotificationRow = Prisma.Prd2qaNotificationGetPayload<{
  include: typeof NOTIFICATION_INCLUDE;
}>;

/** A bug may have no text in its body; then its actual, steps or expected. */
function postText(post: NotificationRow['post']): string {
  return (
    [post.body, post.actual, post.steps, post.expected].find((text) =>
      text?.trim(),
    ) ?? ''
  );
}

function toNotification(row: NotificationRow): NotificationResponse {
  return {
    id: row.notificationId.toString(),
    kind: row.kind as NotificationKind,
    all: row.toAll,
    postCode: row.post.code,
    postTitle: row.post.title,
    commentId: row.commentId?.toString() ?? null,
    actor: toPersonRef(row.actor),
    snippet: snippetOf(row.comment ? row.comment.text : postText(row.post)),
    createdAt: row.createdAt,
    readAt: row.readAt,
  };
}

/**
 * Refuses a mention of anyone but an active board person or `all`. On an
 * edit, people the post already mentioned stay allowed though they have
 * since been switched off; they get no notification.
 */
export async function checkMentions(
  client: Pick<Prisma.TransactionClient, 'prd2qaPerson'>,
  mentions: readonly string[],
  alreadyMentioned: readonly string[] = [],
): Promise<void> {
  const kept = new Set(alreadyMentioned);
  const ids = mentionedPersonIds(mentions).filter((id) => !kept.has(id));
  if (ids.length === 0) return;

  const active = await client.prd2qaPerson.findMany({
    where: { personId: { in: ids.map(BigInt) }, deactivatedAt: null },
    select: { personId: true },
  });
  const found = new Set(active.map((person) => person.personId.toString()));
  const unknown = ids.filter((id) => !found.has(id));
  if (unknown.length > 0) {
    throw new BadRequestException({
      code: 'PRD2QA_MENTION_UNKNOWN',
      message: `Mention active board people or all; not: ${unknown.join(', ')}`,
    });
  }
}

/** Who a mention list reaches among the active people, and how. */
function reach(
  mentions: readonly string[],
  active: readonly string[],
): Map<string, { byName: boolean }> {
  const named = new Set(mentionedPersonIds(mentions));
  const everyone = mentions.includes(MENTION_ALL);
  const reached = new Map<string, { byName: boolean }>();
  for (const id of active) {
    if (named.has(id)) reached.set(id, { byName: true });
    else if (everyone) reached.set(id, { byName: false });
  }
  return reached;
}

/**
 * Makes a mention notification for each active person the post's text or
 * a comment mentions (`all`: everyone active), except the one who wrote
 * it. Given the mentions before an edit, only people newly mentioned. No
 * one gets a second notification for the same post text or comment.
 * Returns how many it made.
 */
export async function notifyMentions(
  tx: Pick<Prisma.TransactionClient, 'prd2qaPerson' | 'prd2qaNotification'>,
  input: {
    actorId: bigint;
    postId: bigint;
    commentId: bigint | null;
    mentions: readonly string[];
    previous?: readonly string[];
    now?: Date;
  },
): Promise<number> {
  if (input.mentions.length === 0) return 0;

  const people = await tx.prd2qaPerson.findMany({
    where: { deactivatedAt: null },
    select: { personId: true },
  });
  const active = people
    .map((person) => person.personId.toString())
    .filter((id) => id !== input.actorId.toString());
  const before = reach(input.previous ?? [], active);
  const candidates = [...reach(input.mentions, active)].filter(
    ([id]) => !before.has(id),
  );
  if (candidates.length === 0) return 0;

  const notified = await tx.prd2qaNotification.findMany({
    where: {
      postId: input.postId,
      commentId: input.commentId,
      kind: 'mention',
      personId: { in: candidates.map(([id]) => BigInt(id)) },
    },
    select: { personId: true },
  });
  const done = new Set(notified.map((row) => row.personId.toString()));
  const recipients = candidates.filter(([id]) => !done.has(id));
  if (recipients.length === 0) return 0;

  const created = await tx.prd2qaNotification.createMany({
    data: recipients.map(([id, { byName }]) => ({
      personId: BigInt(id),
      kind: 'mention',
      postId: input.postId,
      commentId: input.commentId,
      actorId: input.actorId,
      toAll: !byName,
      ...(input.now ? { createdAt: input.now } : {}),
    })),
  });
  return created.count;
}

/**
 * A board person's own notifications: newest first, how many are unread,
 * and marking them read. Nobody sees or marks another person's.
 */
@Injectable()
export class Prd2qaNotificationsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    person: BoardPerson,
    query: ListNotificationsQuery,
  ): Promise<NotificationResponse[]> {
    const rows = await this.prisma.prd2qaNotification.findMany({
      where: {
        personId: person.personId,
        ...(query.before
          ? { notificationId: { lt: BigInt(query.before) } }
          : {}),
      },
      orderBy: { notificationId: 'desc' },
      take: query.limit ?? NOTIFICATION_PAGE_DEFAULT,
      include: NOTIFICATION_INCLUDE,
    });
    return rows.map(toNotification);
  }

  async unreadCount(person: BoardPerson): Promise<{ count: number }> {
    const count = await this.prisma.prd2qaNotification.count({
      where: { personId: person.personId, readAt: null },
    });
    return { count };
  }

  /** Marks the named notifications, or all, read; returns how many stay unread. */
  async markRead(
    person: BoardPerson,
    input: ReadNotificationsInput,
    ipAddress?: string,
    now = new Date(),
  ): Promise<{ count: number }> {
    const everything = input.all === true;
    const ids = input.ids ?? [];
    if (!everything && ids.length === 0) {
      throw new BadRequestException({
        code: 'PRD2QA_READ_TARGET_REQUIRED',
        message: 'Name the notifications to mark read, or send all: true',
      });
    }

    await this.prisma.$transaction(async (tx) => {
      const marked = await tx.prd2qaNotification.updateMany({
        where: {
          personId: person.personId,
          readAt: null,
          ...(everything ? {} : { notificationId: { in: ids.map(BigInt) } }),
        },
        data: { readAt: now },
      });
      if (marked.count > 0) {
        await recordActivity(tx, {
          actorId: person.personId,
          action: 'notification.read',
          target: `person:${person.personId}`,
          data: { count: marked.count, all: everything },
          ipAddress,
        });
      }
    });

    return this.unreadCount(person);
  }
}
