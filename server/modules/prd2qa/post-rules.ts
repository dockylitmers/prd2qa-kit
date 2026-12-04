import { BadRequestException, ForbiddenException } from '@nestjs/common';
import type { IssueLink } from './issue-link';
import { sameMentions } from './mentions';
import type {
  PostDevice,
  PostResolution,
  PostStatus,
  PostType,
  Prd2qaRole,
} from './prd2qa.constants';

/**
 * The statuses each kind of post moves through, in order. A bug that was fixed
 * and an opinion that was implemented wait for the client's retest. Any kind
 * may be put on hold (`pending`), which leaves it open.
 */
export const STATUSES_BY_TYPE: Record<PostType, readonly PostStatus[]> = {
  bug: ['new', 'triaged', 'fixing', 'retest', 'pending', 'closed'],
  opinion: [
    'new',
    'reviewing',
    'reviewed',
    'implementing',
    'retest',
    'pending',
    'closed',
  ],
  question: ['new', 'answered', 'pending', 'closed'],
};

export function isStatusOfType(type: PostType, status: PostStatus): boolean {
  return STATUSES_BY_TYPE[type].includes(status);
}

/** Why each kind of post may be closed; every post needs one when it is closed. */
export const RESOLUTIONS_BY_TYPE: Record<PostType, readonly PostResolution[]> =
  {
    opinion: ['handled_by_data', 'implemented', 'declined', 'merged'],
    bug: ['fixed', 'cannot_reproduce', 'intended', 'merged'],
    question: ['answered', 'merged', 'not_needed'],
  };

export function isResolutionOfType(
  type: PostType,
  resolution: PostResolution,
): boolean {
  return RESOLUTIONS_BY_TYPE[type].includes(resolution);
}

/** A bug whose retest passed is closed as fixed unless told otherwise. */
function automaticResolution(
  current: Pick<PostState, 'type' | 'status'>,
  type: PostType,
  status: PostStatus,
): PostResolution | null {
  return current.type === 'bug' &&
    type === 'bug' &&
    current.status === 'retest' &&
    status === 'closed'
    ? 'fixed'
    : null;
}

export type PostActor = { personId: bigint; role: Prd2qaRole };
export type PersonRef = { id: string; name: string };

export type PostState = {
  type: PostType;
  status: PostStatus;
  resolution: PostResolution | null;
  device: PostDevice | null;
  authorId: bigint;
  assignee: PersonRef | null;
  issues: IssueLink[];
};

export type PostUpdateRequest = {
  type?: PostType;
  status?: PostStatus;
  resolution?: PostResolution;
  /** null takes the device off. */
  device?: PostDevice | null;
  /** null takes the assignee off. */
  assignee?: PersonRef | null;
  addIssue?: IssueLink;
  /** The address of the linked issue to take off. */
  removeIssueUrl?: string;
};

export type PostChangeKind =
  | 'status'
  | 'type'
  | 'device'
  | 'assignee'
  | 'issue_added'
  | 'issue_removed'
  | 'edited';

export type PostChange = {
  kind: PostChangeKind;
  data: Record<string, unknown>;
};

export type BugReportFields = {
  steps: string | null;
  expected: string | null;
  actual: string | null;
};

/**
 * A new post's steps to reproduce, expected and actual result, trimmed, with
 * an empty one as none. Only a bug has them.
 */
export function bugReportFields(
  type: PostType,
  input: {
    steps?: string | null;
    expected?: string | null;
    actual?: string | null;
  },
): BugReportFields {
  const fields = {
    steps: trimToNull(input.steps),
    expected: trimToNull(input.expected),
    actual: trimToNull(input.actual),
  };
  if (type !== 'bug' && Object.values(fields).some((value) => value !== null)) {
    throw new BadRequestException({
      code: 'PRD2QA_BUG_FIELDS_ON_BUG_ONLY',
      message:
        'Only a bug has steps to reproduce, an expected and an actual result',
    });
  }
  return fields;
}

function trimToNull(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

/** Who may set a post's device: its author, an admin or a developer. */
export function canChangeDevice(
  actor: PostActor,
  post: Pick<PostState, 'authorId'>,
): boolean {
  return (
    actor.role === 'admin' ||
    actor.role === 'dev' ||
    post.authorId === actor.personId
  );
}

/**
 * Checks a change to a post against who is making it and returns the post
 * after it with one change per thing that moved; nothing moved, no changes.
 * Anyone on the board may move a post to any status its type has. Only an
 * admin changes the type, the assignee or takes an issue off; the author may
 * also add one. The author, an admin or a developer sets the device. A
 * changed type without a status keeps the status when the new type has it
 * and starts over at `new` otherwise.
 *
 * A post closed now (or changing type while closed) needs a resolution its
 * type allows, which anyone may choose; a bug whose retest passed is closed
 * as fixed by itself. A closed post left alone keeps what it has, even none
 * (a bug or question closed before every type needed one). Reopening drops
 * it.
 */
export function planPostUpdate(
  actor: PostActor,
  current: PostState,
  request: PostUpdateRequest,
): { next: PostState; changes: PostChange[] } {
  const isAdmin = actor.role === 'admin';
  const isAuthor = current.authorId === actor.personId;
  const changes: PostChange[] = [];

  const type = request.type ?? current.type;
  const typeChanged = type !== current.type;
  if (typeChanged && !isAdmin) {
    throw new ForbiddenException('Only an admin can change the type');
  }

  let status = request.status ?? current.status;
  if (request.status === undefined && !isStatusOfType(type, status)) {
    status = 'new';
  }
  if (!isStatusOfType(type, status)) {
    throw new BadRequestException(`A ${type} cannot be ${status}`);
  }

  const resolution = planResolution(
    current,
    { type, status, typeChanged },
    request.resolution,
  );

  if (typeChanged) {
    changes.push({ kind: 'type', data: { from: current.type, to: type } });
  }
  if (status !== current.status || resolution !== current.resolution) {
    changes.push({
      kind: 'status',
      data: {
        from: current.status,
        to: status,
        ...(resolution ? { resolution } : {}),
      },
    });
  }

  let device = current.device;
  if (request.device !== undefined && request.device !== current.device) {
    if (!canChangeDevice(actor, current)) {
      throw new ForbiddenException({
        code: 'PRD2QA_DEVICE_CHANGE_FORBIDDEN',
        message: 'Only the author, an admin or a developer can set the device',
      });
    }
    device = request.device;
    changes.push({
      kind: 'device',
      data: { from: current.device, to: device },
    });
  }

  let assignee = current.assignee;
  if (
    request.assignee !== undefined &&
    request.assignee?.id !== current.assignee?.id
  ) {
    if (!isAdmin) {
      throw new ForbiddenException('Only an admin can assign a post');
    }
    assignee = request.assignee;
    changes.push({
      kind: 'assignee',
      data: { from: current.assignee, to: assignee },
    });
  }

  let issues = current.issues;
  if (request.addIssue) {
    if (!isAdmin && !isAuthor) {
      throw new ForbiddenException(
        'Only the author or an admin can link an issue',
      );
    }
    const added = request.addIssue;
    if (!issues.some((issue) => issue.url === added.url)) {
      issues = [...issues, added];
      changes.push({ kind: 'issue_added', data: { issue: added } });
    }
  }
  if (request.removeIssueUrl !== undefined) {
    if (!isAdmin) {
      throw new ForbiddenException('Only an admin can unlink an issue');
    }
    const removed = issues.find(
      (issue) => issue.url === request.removeIssueUrl?.trim(),
    );
    if (!removed) {
      throw new BadRequestException('That issue is not linked to this post');
    }
    issues = issues.filter((issue) => issue !== removed);
    changes.push({ kind: 'issue_removed', data: { issue: removed } });
  }

  return {
    next: { ...current, type, status, resolution, device, assignee, issues },
    changes,
  };
}

function planResolution(
  current: PostState,
  next: { type: PostType; status: PostStatus; typeChanged: boolean },
  asked: PostResolution | undefined,
): PostResolution | null {
  const { type, status } = next;
  if (status !== 'closed') {
    if (asked !== undefined) {
      throw new BadRequestException({
        code: 'PRD2QA_RESOLUTION_ON_CLOSED_ONLY',
        message: 'Only a closed post has a resolution',
      });
    }
    return null;
  }

  // Closed now, or a closed post changing type: its resolution is decided.
  const deciding = current.status !== 'closed' || next.typeChanged;
  const automatic = automaticResolution(current, type, status);
  const allowed = RESOLUTIONS_BY_TYPE[type];

  if (asked !== undefined && (deciding || asked !== current.resolution)) {
    if (!isResolutionOfType(type, asked)) {
      throw new BadRequestException({
        code: 'PRD2QA_RESOLUTION_NOT_ALLOWED',
        message: `A ${type} is closed as ${allowed.join(', ')}`,
      });
    }
    return asked;
  }
  if (!deciding) return current.resolution;

  const kept =
    current.resolution && isResolutionOfType(type, current.resolution)
      ? current.resolution
      : null;
  const resolution = kept ?? automatic;
  if (!resolution) {
    throw new BadRequestException({
      code: 'PRD2QA_RESOLUTION_REQUIRED',
      message: `Closing a ${type} needs a resolution: ${allowed.join(', ')}`,
    });
  }
  return resolution;
}

/** A post's own text, which its author or an admin may change. */
export type PostContent = {
  title: string;
  body: string;
  steps: string | null;
  expected: string | null;
  actual: string | null;
  /** Person IDs or `all`, without repeats. */
  mentions: string[];
};

export const CONTENT_FIELDS = [
  'title',
  'body',
  'steps',
  'expected',
  'actual',
  'mentions',
] as const;
export type ContentField = (typeof CONTENT_FIELDS)[number];

export type ContentEditRequest = Partial<
  Omit<PostContent, 'steps' | 'expected' | 'actual'>
> & {
  steps?: string | null;
  expected?: string | null;
  actual?: string | null;
};

/** Who may change a post's title and text: its author or an admin. */
export function canEditContent(
  actor: PostActor,
  post: Pick<PostState, 'authorId'>,
): boolean {
  return actor.role === 'admin' || post.authorId === actor.personId;
}

/**
 * Checks an edit of a post's title, text or mentions and returns the text
 * after it with the fields that changed. Only the author or an admin edits;
 * steps, expected and actual are a bug's (of `type`, the type after the
 * change), trimmed with empty as none. Nothing sent, nothing checked.
 */
export function planContentEdit(
  actor: PostActor,
  post: Pick<PostState, 'authorId'> & { type: PostType },
  current: PostContent,
  request: ContentEditRequest,
): { next: PostContent; fields: ContentField[] } {
  const sent = CONTENT_FIELDS.filter((field) => request[field] !== undefined);
  if (sent.length === 0) return { next: current, fields: [] };

  if (!canEditContent(actor, post)) {
    throw new ForbiddenException({
      code: 'PRD2QA_EDIT_FORBIDDEN',
      message: 'Only the author or an admin can edit a post',
    });
  }

  const bugFields = {
    steps: request.steps === undefined ? undefined : trimToNull(request.steps),
    expected:
      request.expected === undefined ? undefined : trimToNull(request.expected),
    actual:
      request.actual === undefined ? undefined : trimToNull(request.actual),
  };
  if (
    post.type !== 'bug' &&
    Object.values(bugFields).some((value) => value != null)
  ) {
    throw new BadRequestException({
      code: 'PRD2QA_BUG_FIELDS_ON_BUG_ONLY',
      message:
        'Only a bug has steps to reproduce, an expected and an actual result',
    });
  }
  const isBug = post.type === 'bug';

  const next: PostContent = {
    title: request.title === undefined ? current.title : request.title.trim(),
    body: request.body ?? current.body,
    steps:
      isBug && bugFields.steps !== undefined ? bugFields.steps : current.steps,
    expected:
      isBug && bugFields.expected !== undefined
        ? bugFields.expected
        : current.expected,
    actual:
      isBug && bugFields.actual !== undefined
        ? bugFields.actual
        : current.actual,
    mentions: request.mentions ?? current.mentions,
  };
  const fields = CONTENT_FIELDS.filter((field) =>
    field === 'mentions'
      ? !sameMentions(next.mentions, current.mentions)
      : next[field] !== current[field],
  );
  return { next, fields };
}
