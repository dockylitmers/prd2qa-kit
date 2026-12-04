import type { ScreenStatus } from "./content";

/** Board accounts are separate from customer accounts. */
export type Prd2qaRole = "admin" | "dev" | "client";

export type Prd2qaActor = { id: string; name: string };

export type Prd2qaUser = {
  id: string;
  email: string;
  name: string;
  role: Prd2qaRole;
};

export type MailOutcome = "sent" | "skipped" | "failed";

export type Prd2qaPerson = Prd2qaUser & {
  active: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  /** A sign-in code waiting to be used, and whether its mail went out. */
  pendingCode: { expiresAt: string; mailStatus: MailOutcome } | null;
};

export type InvitedPerson = Prd2qaPerson & { inviteMail: MailOutcome };

export type Prd2qaLoginCode = {
  code: string;
  expiresAt: string;
  mailStatus: MailOutcome;
};

export type CodeRequested = {
  expiresInSeconds: number;
  resendAfterSeconds: number;
};

export type InvitePersonRequest = {
  email: string;
  name: string;
  role: Prd2qaRole;
};

export type UpdatePersonRequest = { role?: Prd2qaRole; active?: boolean };

export type ScreenStatusRecord = {
  screenId: string;
  status: ScreenStatus;
  by: Prd2qaActor;
  at: string;
};

export type ScreenStatusChange = {
  from: ScreenStatus | null;
  to: ScreenStatus;
  by: Prd2qaActor;
  at: string;
};

export type TcCheckRole = "dev" | "client";
export type TcCheckResult = "pass" | "fail";

export type TcCheck = {
  tcId: string;
  role: TcCheckRole;
  result: TcCheckResult;
  by: Prd2qaActor;
  at: string;
  postCode?: string | null;
};

export type PostType = "bug" | "opinion" | "question";

/** The phone the post is about; Android is `android` on screen too. */
export type PostDevice = "ios" | "android" | "both";

export type PostStatus =
  | "new"
  | "triaged"
  | "fixing"
  | "retest"
  | "reviewing"
  | "reviewed"
  | "implementing"
  | "answered"
  | "pending"
  | "closed";

/** Why a post was closed; each type has its own set. */
export type PostResolution =
  | "handled_by_data"
  | "implemented"
  | "declined"
  | "merged"
  | "fixed"
  | "cannot_reproduce"
  | "intended"
  | "answered"
  | "not_needed";

/** A person or everyone (`all`) a post or comment calls on. */
export type MentionTarget = string;

/** Someone who can be mentioned: an active board user. */
export type MentionablePerson = {
  id: string;
  name: string;
  /** The account email before its `@`. */
  handle: string;
  role: Prd2qaRole;
};

export type Prd2qaNotification = {
  id: string;
  kind: "mention" | string;
  postCode: string;
  postTitle: string;
  commentId: string | null;
  actor: Prd2qaActor;
  /** The first 120 characters of the text that mentioned. */
  snippet: string;
  /** The person was called on only through `all`. */
  all: boolean;
  createdAt: string;
  readAt: string | null;
};

export type NotificationsQuery = { limit?: number; before?: string };

export type ReadNotificationsRequest = { ids: string[] } | { all: true };

export type IssueTool = "github" | "jira" | "linear" | "link";
/** Read by the API from the address: `my-app#123`, `ABC-12` or the host. */
export type IssueLink = { tool: IssueTool; key: string; url: string };

export type Attachment = {
  url: string;
  contentType: string;
  size: number;
  name: string | null;
};

export type PostSummary = {
  code: string;
  type: PostType;
  title: string;
  body: string;
  screenId: string | null;
  /** TC and requirement IDs the post is about. */
  links: string[];
  /** Missing, like the bug fields, from an API that predates them. */
  device?: PostDevice | null;
  /** A bug's steps to reproduce, expected and actual result. */
  steps?: string | null;
  expected?: string | null;
  actual?: string | null;
  issues: IssueLink[];
  status: PostStatus;
  resolution: PostResolution | null;
  author: Prd2qaActor;
  assignee: Prd2qaActor | null;
  attachments: Attachment[];
  createdAt: string;
  updatedAt: string;
  commentCount: number;
  /** Who the text calls on, as people's IDs or `all`. */
  mentions?: MentionTarget[] | null;
  /** When the title or text was last changed. */
  editedAt?: string | null;
};

export type PostEventKind =
  | "created"
  | "status"
  | "type"
  | "device"
  | "assignee"
  | "issue_added"
  | "issue_removed"
  | "edited"
  | "referenced";

/**
 * What changed: status, type and device `{from, to}` (status also `resolution`),
 * assignee `{from, to}` as people, issues `{issue}`, edited `{fields}`.
 * referenced: another post's text or comment mentions this post,
 * `{code, title, commentId}` of that post (its title as it is now; the
 * comment null for the post's own text).
 */
export type PostEvent = {
  kind: "event";
  event: PostEventKind | string;
  data: Record<string, unknown> | null;
  by: Prd2qaActor;
  at: string;
};

export type PostComment = {
  kind: "comment";
  id: string;
  text: string;
  issue: IssueLink | null;
  attachments: Attachment[];
  author: Prd2qaActor;
  at: string;
  mentions?: MentionTarget[] | null;
};

export type PostDetail = PostSummary & {
  timeline: (PostEvent | PostComment)[];
};

export type PostListQuery = {
  screenId?: string;
  type?: PostType;
  state?: "open" | "closed";
};

/** Issues and attachments go as addresses; the API reads them. */
export type CreatePostRequest = {
  type: PostType;
  title: string;
  body: string;
  screenId?: string;
  links: string[];
  issues: string[];
  attachments: string[];
  device?: PostDevice | null;
  /** A bug's fields; empty ones are left out of the request. */
  steps?: string;
  expected?: string;
  actual?: string;
  mentions?: MentionTarget[];
};

/** The text a post's author or an admin can change afterwards. */
export type PostContentFields = {
  title?: string;
  body?: string;
  /** A bug's only; an empty one clears it. */
  steps?: string;
  expected?: string;
  actual?: string;
  mentions?: MentionTarget[];
};

export type UpdatePostRequest = PostContentFields & {
  status?: PostStatus;
  resolution?: PostResolution;
  type?: PostType;
  /** `null` takes the device off. */
  device?: PostDevice | null;
  assignee?: string | null;
  addIssue?: string;
  removeIssue?: string;
};

export type CreateCommentRequest = {
  text: string;
  issue?: string;
  attachments: string[];
  mentions?: MentionTarget[];
};

/**
 * A key user story as the board changed it. A row with `baseId` changes,
 * moves or (deleted) hides the content file story of that ID; a null field
 * there keeps the file's own. A row without one is a story added here.
 */
export type StoryRecord = {
  id: string;
  area: string;
  baseId: string | null;
  titleKo: string | null;
  /** With titleKo set, null shows the Korean title. */
  titleEn: string | null;
  steps: string[] | null;
  position: number | null;
  deleted: boolean;
  createdBy: Prd2qaActor;
  createdAt: string;
  by: Prd2qaActor;
  at: string;
};

/** The two titles and the steps a story form saves. */
export type StoryFields = {
  titleKo: string;
  titleEn: string | null;
  steps: string[];
};

export type CreateStoryRequest =
  | (StoryFields & { area: string; baseId?: string; position?: number })
  | { area: string; baseId: string; deleted: true };

export type StoryOrderItem =
  | { id: string; position: number }
  | { baseId: string; position: number };
