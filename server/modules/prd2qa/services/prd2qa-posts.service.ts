import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../host';
import { recordActivity } from '../activity';
import type { BoardPerson } from '../guards/prd2qa-auth.guard';
import {
  type IssueLink,
  parseIssueLink,
  readIssueLink,
  readIssueLinks,
} from '../issue-link';
import {
  PERSON_REF_SELECT,
  type PersonRefResponse,
  toPersonRef,
  toPersonRefOrNull,
} from '../person-ref';
import { normalizeMentions, readMentions } from '../mentions';
import {
  bugReportFields,
  type ContentField,
  type PersonRef,
  type PostChange,
  planContentEdit,
  planPostUpdate,
} from '../post-rules';
import {
  CURRENT_ROUND,
  POST_STATUSES,
  type PostDevice,
  type PostResolution,
  type PostStatus,
  type PostType,
  PRD2QA_PROJECT_KEY,
} from '../prd2qa.constants';
import {
  POST_TEXT_FIELDS,
  postText,
  REFERENCED_EVENT,
  readPostReferences,
  readReference,
} from '../references';
import {
  type AttachmentResponse,
  claimAttachments,
  toAttachment,
} from './prd2qa-attachments.service';
import { checkMentions, notifyMentions } from './prd2qa-notifications.service';

const ATTACHMENT_SELECT = {
  url: true,
  contentType: true,
  size: true,
  originalName: true,
} as const;

const POST_INCLUDE = {
  author: { select: PERSON_REF_SELECT },
  assignee: { select: PERSON_REF_SELECT },
  attachments: {
    orderBy: { attachmentId: 'asc' },
    select: ATTACHMENT_SELECT,
  },
  _count: { select: { comments: true } },
} satisfies Prisma.Prd2qaPostInclude;

type PostRow = Prisma.Prd2qaPostGetPayload<{ include: typeof POST_INCLUDE }>;

export type PostResponse = {
  code: string;
  type: string;
  status: string;
  resolution: string | null;
  title: string;
  body: string;
  /** A bug's steps to reproduce, expected and actual result. */
  steps: string | null;
  expected: string | null;
  actual: string | null;
  /** ios, android or both. */
  device: string | null;
  screenId: string | null;
  links: string[];
  issues: IssueLink[];
  author: PersonRefResponse;
  assignee: PersonRefResponse | null;
  attachments: AttachmentResponse[];
  /** Person IDs or `all`; empty when the text mentions no one. */
  mentions: string[];
  commentCount: number;
  createdAt: Date;
  updatedAt: Date;
  /** When the title or text was last edited; null if never. */
  editedAt: Date | null;
};

export type CommentResponse = {
  kind: 'comment';
  id: string;
  text: string;
  issue: IssueLink | null;
  attachments: AttachmentResponse[];
  /** Person IDs or `all`; empty when the comment mentions no one. */
  mentions: string[];
  author: PersonRefResponse;
  at: Date;
};

export type EventResponse = {
  kind: 'event';
  /**
   * created, status, type, device, assignee, issue_added, issue_removed,
   * edited (`{ fields }`) or referenced: another post's text or comment
   * mentions this post (`{ code, title, commentId }`, its title as it is now).
   */
  event: string;
  data: Prisma.JsonValue;
  by: PersonRefResponse;
  at: Date;
};

export type PostDetailResponse = PostResponse & {
  timeline: Array<EventResponse | CommentResponse>;
};

export type ListPostsQuery = {
  screenId?: string;
  type?: PostType;
  /** open, closed, or one status. */
  state?: string;
};

export type CreatePostInput = {
  type: PostType;
  title: string;
  body: string;
  /** Bugs only; empty is none. */
  steps?: string | null;
  expected?: string | null;
  actual?: string | null;
  device?: PostDevice | null;
  screenId?: string;
  links?: string[];
  issues?: string[];
  attachments?: string[];
  /** Person IDs or `all`. */
  mentions?: string[];
};

export type UpdatePostInput = {
  status?: PostStatus;
  type?: PostType;
  resolution?: PostResolution;
  /** null takes the device off. */
  device?: PostDevice | null;
  /** A person ID, or null to take the assignee off. */
  assignee?: string | null;
  addIssue?: string;
  removeIssue?: string;
  /** The author's or an admin's edit of the text. */
  title?: string;
  body?: string;
  /** Bugs only; empty is none. */
  steps?: string | null;
  expected?: string | null;
  actual?: string | null;
  /** Who the text mentions now: person IDs or `all`. */
  mentions?: string[];
};

export type CreateCommentInput = {
  text: string;
  issue?: string;
  attachments?: string[];
  /** Person IDs or `all`. */
  mentions?: string[];
};

function readLinks(value: Prisma.JsonValue): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string')
    : [];
}

function toPost(row: PostRow): PostResponse {
  return {
    code: row.code,
    type: row.type,
    status: row.status,
    resolution: row.resolution,
    title: row.title,
    body: row.body,
    steps: row.steps,
    expected: row.expected,
    actual: row.actual,
    device: row.device,
    screenId: row.screenId,
    links: readLinks(row.links),
    issues: readIssueLinks(row.issues),
    author: toPersonRef(row.author),
    assignee: toPersonRefOrNull(row.assignee),
    attachments: row.attachments.map(toAttachment),
    mentions: readMentions(row.mentions),
    commentCount: row._count.comments,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    editedAt: row.editedAt,
  };
}

/** Stored as given, or as null when the text mentions no one. */
function mentionsColumn(
  mentions: string[],
): Prisma.InputJsonValue | typeof Prisma.DbNull {
  return mentions.length > 0 ? mentions : Prisma.DbNull;
}

function requireIssue(url: string): IssueLink {
  const issue = parseIssueLink(url);
  if (!issue) {
    throw new BadRequestException(`Not a web address: ${url.slice(0, 80)}`);
  }
  return issue;
}

function uniqueIssues(urls: string[]): IssueLink[] {
  const issues = urls.map(requireIssue);
  return issues.filter(
    (issue, index) =>
      issues.findIndex((other) => other.url === issue.url) === index,
  );
}

function statusFilter(state: string | undefined): Prisma.Prd2qaPostWhereInput {
  if (!state) return {};
  if (state === 'open') return { status: { not: 'closed' } };
  if ((POST_STATUSES as readonly string[]).includes(state)) {
    return { status: state };
  }
  return {};
}

/**
 * Bugs, opinions and questions with their timeline. Each post is coded
 * `PS-<n>` in the order written; every change to it is kept as an event.
 */
@Injectable()
export class Prd2qaPostsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: ListPostsQuery): Promise<PostResponse[]> {
    const rows = await this.prisma.prd2qaPost.findMany({
      where: {
        ...(query.screenId ? { screenId: query.screenId } : {}),
        ...(query.type ? { type: query.type } : {}),
        ...statusFilter(query.state),
      },
      orderBy: { postId: 'desc' },
      include: POST_INCLUDE,
    });
    return rows.map(toPost);
  }

  async get(code: string): Promise<PostDetailResponse> {
    const row = await this.prisma.prd2qaPost.findUnique({
      where: { code },
      include: {
        ...POST_INCLUDE,
        events: {
          orderBy: { eventId: 'asc' },
          include: { actor: { select: PERSON_REF_SELECT } },
        },
        comments: {
          orderBy: { commentId: 'asc' },
          include: {
            author: { select: PERSON_REF_SELECT },
            attachments: {
              orderBy: { attachmentId: 'asc' },
              select: ATTACHMENT_SELECT,
            },
          },
        },
      },
    });
    if (!row) throw new NotFoundException('No such post');

    const titles = await this.referenceTitles(row.events);
    const events: EventResponse[] = row.events.map((event) => ({
      kind: 'event',
      event: event.kind,
      data:
        event.kind === REFERENCED_EVENT
          ? referenceData(event.data, titles)
          : event.data,
      by: toPersonRef(event.actor),
      at: event.createdAt,
    }));
    const comments: CommentResponse[] = row.comments.map((comment) =>
      toComment(comment),
    );
    const timeline = [...events, ...comments].sort(
      (a, b) => a.at.getTime() - b.at.getTime(),
    );

    return { ...toPost(row), timeline };
  }

  async create(
    actor: BoardPerson,
    input: CreatePostInput,
    ipAddress?: string,
    now = new Date(),
  ): Promise<PostDetailResponse> {
    const links = [...new Set(input.links ?? [])];
    const issues = uniqueIssues(input.issues ?? []);
    const bugFields = bugReportFields(input.type, input);
    const mentions = normalizeMentions(input.mentions ?? []);
    await checkMentions(this.prisma, mentions);
    const references = readPostReferences(
      postText({ body: input.body, ...bugFields }),
    );

    const code = await this.prisma.$transaction(async (tx) => {
      const postCode = await nextPostCode(tx);
      const post = await tx.prd2qaPost.create({
        data: {
          code: postCode,
          type: input.type,
          status: 'new',
          title: input.title.trim(),
          body: input.body,
          ...bugFields,
          device: input.device ?? null,
          screenId: input.screenId ?? null,
          links,
          issues,
          mentions: mentionsColumn(mentions),
          authorId: actor.personId,
          createdAt: now,
        },
        select: { postId: true },
      });
      await tx.prd2qaPostEvent.create({
        data: {
          postId: post.postId,
          kind: 'created',
          data: { type: input.type },
          actorId: actor.personId,
          createdAt: now,
        },
      });
      await claimAttachments(tx, actor, input.attachments ?? [], {
        postId: post.postId,
      });
      await recordReferences(tx, {
        source: { postId: post.postId, code: postCode },
        commentId: null,
        codes: references,
        actorId: actor.personId,
        now,
      });
      const linkedChecks = await linkFailedChecks(tx, post.postId, {
        links,
        screenId: input.screenId,
      });
      const notified = await notifyMentions(tx, {
        actorId: actor.personId,
        postId: post.postId,
        commentId: null,
        mentions,
        now,
      });
      await recordActivity(tx, {
        actorId: actor.personId,
        action: 'post.created',
        target: `post:${postCode}`,
        data: {
          type: input.type,
          screenId: input.screenId ?? null,
          linkedChecks,
          notified,
        },
        ipAddress,
      });
      return postCode;
    });

    return this.get(code);
  }

  async update(
    actor: BoardPerson,
    code: string,
    input: UpdatePostInput,
    ipAddress?: string,
    now = new Date(),
  ): Promise<PostDetailResponse> {
    const post = await this.prisma.prd2qaPost.findUnique({
      where: { code },
      include: { assignee: { select: PERSON_REF_SELECT } },
    });
    if (!post) throw new NotFoundException('No such post');

    const { next, changes: postChanges } = planPostUpdate(
      actor,
      {
        type: post.type as PostType,
        status: post.status as PostStatus,
        resolution: post.resolution as PostResolution | null,
        device: post.device as PostDevice | null,
        authorId: post.authorId,
        assignee: toPersonRefOrNull(post.assignee),
        issues: readIssueLinks(post.issues),
      },
      {
        type: input.type,
        status: input.status,
        resolution: input.resolution,
        device: input.device,
        assignee:
          input.assignee === undefined
            ? undefined
            : await this.findAssignee(input.assignee),
        addIssue:
          input.addIssue === undefined
            ? undefined
            : requireIssue(input.addIssue),
        removeIssueUrl: input.removeIssue,
      },
    );

    const mentionedBefore = readMentions(post.mentions);
    const content = planContentEdit(
      actor,
      { authorId: post.authorId, type: next.type },
      {
        title: post.title,
        body: post.body,
        steps: post.steps,
        expected: post.expected,
        actual: post.actual,
        mentions: mentionedBefore,
      },
      {
        title: input.title,
        body: input.body,
        steps: input.steps,
        expected: input.expected,
        actual: input.actual,
        mentions:
          input.mentions === undefined
            ? undefined
            : normalizeMentions(input.mentions),
      },
    );
    const edited = content.fields.length > 0;
    if (content.fields.includes('mentions')) {
      await checkMentions(this.prisma, content.next.mentions, mentionedBefore);
    }
    const changes: PostChange[] = edited
      ? [...postChanges, { kind: 'edited', data: { fields: content.fields } }]
      : postChanges;
    if (changes.length === 0) return this.get(code);
    // Only posts the text did not mention before the edit.
    const referencedBefore = new Set(readPostReferences(postText(post)));
    const references = content.fields.some(isTextField)
      ? readPostReferences(postText(content.next)).filter(
          (reference) => !referencedBefore.has(reference),
        )
      : [];

    await this.prisma.$transaction(async (tx) => {
      // Two people changing the same post: the second one reloads first.
      const updated = await tx.prd2qaPost.updateMany({
        where: { postId: post.postId, updatedAt: post.updatedAt },
        data: {
          type: next.type,
          status: next.status,
          resolution: next.resolution,
          device: next.device,
          assigneeId: next.assignee ? BigInt(next.assignee.id) : null,
          issues: next.issues,
          ...(edited
            ? {
                title: content.next.title,
                body: content.next.body,
                steps: content.next.steps,
                expected: content.next.expected,
                actual: content.next.actual,
                mentions: mentionsColumn(content.next.mentions),
                editedAt: now,
              }
            : {}),
        },
      });
      if (updated.count === 0) {
        throw new ConflictException(
          'Someone changed this post just now; reload it and try again',
        );
      }
      await tx.prd2qaPostEvent.createMany({
        data: changes.map((change) => ({
          postId: post.postId,
          kind: change.kind,
          data: change.data as Prisma.InputJsonValue,
          actorId: actor.personId,
          createdAt: now,
        })),
      });
      // The update above holds the post's row: a comment on it or another
      // edit naming the same post at once waits for this one.
      await recordReferences(tx, {
        source: { postId: post.postId, code: post.code },
        commentId: null,
        codes: references,
        actorId: actor.personId,
        now,
      });
      const notified = content.fields.includes('mentions')
        ? await notifyMentions(tx, {
            actorId: actor.personId,
            postId: post.postId,
            commentId: null,
            mentions: content.next.mentions,
            previous: mentionedBefore,
            now,
          })
        : 0;
      await recordActivity(tx, {
        actorId: actor.personId,
        action: 'post.updated',
        target: `post:${code}`,
        data: {
          changes: changes.map((change) => change.kind),
          ...(edited ? { fields: content.fields, notified } : {}),
        },
        ipAddress,
      });
    });

    return this.get(code);
  }

  async comment(
    actor: BoardPerson,
    code: string,
    input: CreateCommentInput,
    ipAddress?: string,
    now = new Date(),
  ): Promise<CommentResponse> {
    const post = await this.prisma.prd2qaPost.findUnique({
      where: { code },
      select: { postId: true, code: true },
    });
    if (!post) throw new NotFoundException('No such post');
    const issue = input.issue ? requireIssue(input.issue) : null;
    const mentions = normalizeMentions(input.mentions ?? []);
    await checkMentions(this.prisma, mentions);
    const references = readPostReferences(input.text).filter(
      (reference) => reference !== post.code,
    );

    const commentId = await this.prisma.$transaction(async (tx) => {
      if (references.length > 0) {
        // Holds this post's row, as an edit of it does: a second comment or
        // edit naming the same post at once waits, then finds this line.
        await tx.$queryRaw`SELECT post_id FROM prd2qa_post WHERE post_id = ${post.postId} FOR UPDATE`;
      }
      const created = await tx.prd2qaComment.create({
        data: {
          postId: post.postId,
          text: input.text,
          issue: issue ?? Prisma.DbNull,
          mentions: mentionsColumn(mentions),
          authorId: actor.personId,
          createdAt: now,
        },
        select: { commentId: true },
      });
      await claimAttachments(tx, actor, input.attachments ?? [], {
        commentId: created.commentId,
      });
      await recordReferences(tx, {
        source: post,
        commentId: created.commentId,
        codes: references,
        actorId: actor.personId,
        now,
      });
      const notified = await notifyMentions(tx, {
        actorId: actor.personId,
        postId: post.postId,
        commentId: created.commentId,
        mentions,
        now,
      });
      await recordActivity(tx, {
        actorId: actor.personId,
        action: 'comment.created',
        target: `post:${code}`,
        data: { commentId: created.commentId.toString(), notified },
        ipAddress,
      });
      return created.commentId;
    });

    const comment = await this.prisma.prd2qaComment.findUniqueOrThrow({
      where: { commentId },
      include: {
        author: { select: PERSON_REF_SELECT },
        attachments: {
          orderBy: { attachmentId: 'asc' },
          select: ATTACHMENT_SELECT,
        },
      },
    });
    return toComment(comment);
  }

  /**
   * Deletes a comment for good: its author or an admin. Its mention
   * notifications and attachment records go with it; the files stay in the
   * bucket. A line it put on a post it named (`#PS-n`) moves to what on this
   * post still names that post, or goes when nothing does. Returns the post.
   */
  async deleteComment(
    actor: BoardPerson,
    code: string,
    commentId: string,
    ipAddress?: string,
  ): Promise<PostDetailResponse> {
    const found = await this.prisma.prd2qaPost.findUnique({
      where: { code },
      select: { postId: true },
    });
    if (!found) throw new NotFoundException('No such post');
    const id = BigInt(commentId);

    await this.prisma.$transaction(async (tx) => {
      // Holds this post's row, as a comment or an edit naming another post
      // does, so its text and lines are read as they stay until this ends.
      await tx.$queryRaw`SELECT post_id FROM prd2qa_post WHERE post_id = ${found.postId} FOR UPDATE`;
      const post = await tx.prd2qaPost.findUnique({
        where: { postId: found.postId },
        select: {
          postId: true,
          code: true,
          body: true,
          steps: true,
          expected: true,
          actual: true,
          authorId: true,
          createdAt: true,
          editedAt: true,
        },
      });
      if (!post) throw new NotFoundException('No such post');
      const comment = await tx.prd2qaComment.findFirst({
        where: { commentId: id, postId: post.postId },
        select: { authorId: true },
      });
      if (!comment) throw new NotFoundException('No such comment');
      if (actor.role !== 'admin' && comment.authorId !== actor.personId) {
        throw new ForbiddenException({
          code: 'PRD2QA_COMMENT_DELETE_FORBIDDEN',
          message: 'Only its author or an admin can delete a comment',
        });
      }

      const notifications = await tx.prd2qaNotification.deleteMany({
        where: { commentId: id },
      });
      const attachments = await tx.prd2qaAttachment.deleteMany({
        where: { commentId: id },
      });
      const references = await moveCommentReferences(tx, post, id);
      await tx.prd2qaComment.delete({ where: { commentId: id } });
      await recordActivity(tx, {
        actorId: actor.personId,
        action: 'comment.deleted',
        target: `post:${code}`,
        data: {
          commentId,
          authorId: comment.authorId.toString(),
          notifications: notifications.count,
          attachments: attachments.count,
          ...references,
        },
        ipAddress,
      });
    });

    return this.get(code);
  }

  /** The person to assign: anyone active on the board. */
  private async findAssignee(id: string | null): Promise<PersonRef | null> {
    if (id === null) return null;
    const person = await this.prisma.prd2qaPerson.findFirst({
      where: { personId: BigInt(id), deactivatedAt: null },
      select: PERSON_REF_SELECT,
    });
    if (!person) {
      throw new BadRequestException('Assign the post to an active person');
    }
    return toPersonRef(person);
  }

  /**
   * The title of each post the timeline's `referenced` lines name, read now
   * so that a title changed since shows as it is.
   */
  private async referenceTitles(
    events: Array<{ kind: string; data: Prisma.JsonValue }>,
  ): Promise<Map<string, string>> {
    const codes = [
      ...new Set(
        events.flatMap((event) =>
          event.kind === REFERENCED_EVENT
            ? (readReference(event.data)?.code ?? [])
            : [],
        ),
      ),
    ];
    if (codes.length === 0) return new Map();
    const posts = await this.prisma.prd2qaPost.findMany({
      where: { code: { in: codes } },
      select: { code: true, title: true },
    });
    return new Map(posts.map((post) => [post.code, post.title]));
  }
}

function isTextField(field: ContentField): boolean {
  return (POST_TEXT_FIELDS as readonly string[]).includes(field);
}

/**
 * A `referenced` line as the timeline answers it: the code of the post that
 * mentions this one, that post's title now (null if it cannot be found) and
 * the comment the mention is in, if any.
 */
function referenceData(
  value: Prisma.JsonValue,
  titles: ReadonlyMap<string, string>,
): Prisma.JsonValue {
  const reference = readReference(value);
  if (!reference) return value;
  return {
    code: reference.code,
    title: titles.get(reference.code) ?? null,
    commentId: reference.commentId,
  };
}

function toComment(comment: {
  commentId: bigint;
  text: string;
  issue: Prisma.JsonValue;
  mentions: Prisma.JsonValue;
  createdAt: Date;
  author: { personId: bigint; name: string };
  attachments: Array<{
    url: string;
    contentType: string;
    size: number;
    originalName: string | null;
  }>;
}): CommentResponse {
  return {
    kind: 'comment',
    id: comment.commentId.toString(),
    text: comment.text,
    issue: readIssueLink(comment.issue),
    attachments: comment.attachments.map(toAttachment),
    mentions: readMentions(comment.mentions),
    author: toPersonRef(comment.author),
    at: comment.createdAt,
  };
}

/**
 * The next post code, `PS-1`, `PS-2`, …: the counter row is locked by the
 * increment until the post is written, so codes never repeat.
 */
export async function nextPostCode(
  tx: Pick<Prisma.TransactionClient, 'prd2qaCodeSequence'>,
  projectKey = PRD2QA_PROJECT_KEY,
): Promise<string> {
  const increment = () =>
    tx.prd2qaCodeSequence.updateMany({
      where: { projectKey },
      data: { lastNumber: { increment: 1 } },
    });

  const incremented = await increment();
  if (incremented.count === 0) {
    try {
      await tx.prd2qaCodeSequence.create({
        data: { projectKey, lastNumber: 1 },
      });
      return `${projectKey}-1`;
    } catch (error) {
      // Another first post created the counter a moment ago.
      if (
        !(error instanceof Prisma.PrismaClientKnownRequestError) ||
        error.code !== 'P2002'
      ) {
        throw error;
      }
      await increment();
    }
  }

  const counter = await tx.prd2qaCodeSequence.findUniqueOrThrow({
    where: { projectKey },
    select: { lastNumber: true },
  });
  return `${projectKey}-${counter.lastNumber}`;
}

/**
 * Ties a new post to the failures it is about: for each test case it links,
 * the most recent failed check (on its screen, when it has one) that has no
 * post yet. Returns how many checks it tied.
 */
export async function linkFailedChecks(
  tx: Pick<Prisma.TransactionClient, 'prd2qaTcCheck'>,
  postId: bigint,
  post: { links: string[]; screenId?: string },
): Promise<number> {
  if (post.links.length === 0) return 0;

  const failed = await tx.prd2qaTcCheck.findMany({
    where: {
      round: CURRENT_ROUND,
      tcId: { in: post.links },
      result: 'fail',
      postId: null,
      ...(post.screenId ? { screenId: post.screenId } : {}),
    },
    orderBy: [{ checkedAt: 'desc' }, { tcCheckId: 'desc' }],
    select: { tcCheckId: true, tcId: true },
  });
  const latestByTc = new Map<string, bigint>();
  for (const check of failed) {
    if (!latestByTc.has(check.tcId))
      latestByTc.set(check.tcId, check.tcCheckId);
  }
  if (latestByTc.size === 0) return 0;

  // Still without a post: another post written at the same moment keeps its.
  const linked = await tx.prd2qaTcCheck.updateMany({
    where: { tcCheckId: { in: [...latestByTc.values()] }, postId: null },
    data: { postId },
  });
  return linked.count;
}

/**
 * Puts a `referenced` line on each post a newly written text mentions as
 * `#PS-12`, by its writer at the time written; the post the text belongs to
 * is the source. A post gets one line per post that mentions it, from that
 * post's text or any of its comments, so naming it again adds nothing. The
 * source itself and codes no post has are skipped; nobody is notified.
 * Returns how many lines it wrote.
 */
export async function recordReferences(
  tx: Pick<Prisma.TransactionClient, 'prd2qaPost' | 'prd2qaPostEvent'>,
  reference: {
    source: { postId: bigint; code: string };
    /** The comment the text is, or null for the post's own text. */
    commentId: bigint | null;
    codes: string[];
    actorId: bigint;
    now: Date;
  },
): Promise<number> {
  const { source } = reference;
  const codes = reference.codes.filter((code) => code !== source.code);
  if (codes.length === 0) return 0;

  const targets = await tx.prd2qaPost.findMany({
    where: { code: { in: codes }, postId: { not: source.postId } },
    select: { postId: true, code: true },
  });
  if (targets.length === 0) return 0;
  const lines = await tx.prd2qaPostEvent.findMany({
    where: {
      kind: REFERENCED_EVENT,
      postId: { in: targets.map((target) => target.postId) },
    },
    select: { postId: true, data: true },
  });
  const mentionedBefore = new Set(
    lines
      .filter((line) => readReference(line.data)?.code === source.code)
      .map((line) => line.postId),
  );
  const fresh = targets
    .filter((target) => !mentionedBefore.has(target.postId))
    .sort((a, b) => codes.indexOf(a.code) - codes.indexOf(b.code));
  if (fresh.length === 0) return 0;

  await tx.prd2qaPostEvent.createMany({
    data: fresh.map((target) => ({
      postId: target.postId,
      kind: REFERENCED_EVENT,
      data: {
        code: source.code,
        commentId: reference.commentId?.toString() ?? null,
      },
      actorId: reference.actorId,
      createdAt: reference.now,
    })),
  });
  return fresh.length;
}

/**
 * Before a comment is deleted: each `referenced` line it put on another post
 * moves to what on the source post still names that post (its own text
 * first, then its oldest other comment), with that text's writer and time,
 * or is deleted when nothing does.
 */
export async function moveCommentReferences(
  tx: Pick<
    Prisma.TransactionClient,
    'prd2qaPost' | 'prd2qaPostEvent' | 'prd2qaComment'
  >,
  source: {
    postId: bigint;
    code: string;
    body: string;
    steps: string | null;
    expected: string | null;
    actual: string | null;
    authorId: bigint;
    createdAt: Date;
    editedAt: Date | null;
  },
  commentId: bigint,
): Promise<{ referencesMoved: number; referencesRemoved: number }> {
  const deleted = commentId.toString();
  const lines = (
    await tx.prd2qaPostEvent.findMany({
      where: { kind: REFERENCED_EVENT },
      select: { eventId: true, postId: true, data: true },
    })
  ).filter((line) => {
    const reference = readReference(line.data);
    return reference?.code === source.code && reference.commentId === deleted;
  });
  if (lines.length === 0) return { referencesMoved: 0, referencesRemoved: 0 };

  const targets = await tx.prd2qaPost.findMany({
    where: { postId: { in: lines.map((line) => line.postId) } },
    select: { postId: true, code: true },
  });
  const codeOf = new Map(targets.map((target) => [target.postId, target.code]));
  const inText = new Set(readPostReferences(postText(source)));
  const others = await tx.prd2qaComment.findMany({
    where: { postId: source.postId, commentId: { not: commentId } },
    orderBy: { commentId: 'asc' },
    select: { commentId: true, text: true, authorId: true, createdAt: true },
  });
  const inComments = others.map((other) => ({
    commentId: other.commentId.toString(),
    codes: new Set(readPostReferences(other.text)),
    actorId: other.authorId,
    createdAt: other.createdAt,
  }));
  // The post's own text: by its author, as last written.
  const ownText = {
    commentId: null,
    actorId: source.authorId,
    createdAt: source.editedAt ?? source.createdAt,
  };

  let referencesMoved = 0;
  let referencesRemoved = 0;
  for (const line of lines) {
    const target = codeOf.get(line.postId);
    const still = !target
      ? undefined
      : inText.has(target)
        ? ownText
        : inComments.find((other) => other.codes.has(target));
    if (still === undefined) {
      await tx.prd2qaPostEvent.delete({ where: { eventId: line.eventId } });
      referencesRemoved += 1;
    } else {
      // The line names whoever wrote the text that still names the post,
      // and when, as a line written for that text would.
      await tx.prd2qaPostEvent.update({
        where: { eventId: line.eventId },
        data: {
          data: { code: source.code, commentId: still.commentId },
          actorId: still.actorId,
          createdAt: still.createdAt,
        },
      });
      referencesMoved += 1;
    }
  }
  return { referencesMoved, referencesRemoved };
}
