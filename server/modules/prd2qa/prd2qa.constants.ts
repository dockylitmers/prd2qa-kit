/** The QA board's fixed values. */

/**
 * Prefix of post codes (QA-12). Must equal `key` in docs/prd2qa/project.yaml;
 * set PRD2QA_PROJECT_KEY in the API env.
 */
export const PRD2QA_PROJECT_KEY = (
  process.env.PRD2QA_PROJECT_KEY?.trim() || 'QA'
).toUpperCase();

/** The token audience; the board accepts no other token and no app token. */
export const PRD2QA_TOKEN_AUDIENCE = 'prd2qa';
export const PRD2QA_TOKEN_TTL_SECONDS = 14 * 24 * 60 * 60;

/**
 * A pass for one upload sent straight from the browser: its own audience,
 * so it is no board token and a board token is not one, ten minutes, one use.
 */
export const PRD2QA_UPLOAD_TOKEN_AUDIENCE = 'prd2qa-upload';
export const PRD2QA_UPLOAD_TOKEN_TTL_SECONDS = 10 * 60;
/**
 * Where that upload goes, under the API's public address: PRD2QA_API_URL,
 * else APP_URL.
 */
export const ATTACHMENT_UPLOAD_PATH = '/api/v1/prd2qa/attachments';

/** Six digits, good for ten minutes and one use; the fifth miss retires it. */
export const LOGIN_CODE_TTL_MS = 10 * 60_000;
export const LOGIN_CODE_MAX_FAILURES = 5;
/** A person gets one code a minute and five an hour. */
export const LOGIN_CODE_RESEND_MS = 60_000;
export const LOGIN_CODE_HOURLY_LIMIT = 5;
/**
 * Misses per person, whatever the code: after ten on codes issued in the
 * last hour, or twenty in the last day, no code is checked until those codes
 * age. A guesser gets about twenty tries a day and at most 930 in a month
 * (under one in a thousand to hit); a few typos pause a person for an hour
 * at most.
 */
export const LOGIN_HOURLY_MISS_LIMIT = 10;
export const LOGIN_DAILY_MISS_LIMIT = 20;

/** Uploads are images or videos up to 50 MB. */
export const MAX_ATTACHMENT_BYTES = 50 * 1024 * 1024;
export const ATTACHMENT_TOO_LARGE_MESSAGE = 'Files can be up to 50 MB';
/**
 * Under admin/ because the bucket lets anyone read only admin/*: for the first
 * review, attachments are public files seen by whoever has the URL.
 */
export const ATTACHMENT_KEY_PREFIX = 'admin/prd2qa/attachments/';

/** The board has one review round so far. */
export const CURRENT_ROUND = 1;

export const PRD2QA_ROLES = ['admin', 'dev', 'client'] as const;
export type Prd2qaRole = (typeof PRD2QA_ROLES)[number];

export const SCREEN_STATUSES = [
  'plan',
  'dev',
  'built',
  'review',
  'done',
] as const;
export type ScreenStatus = (typeof SCREEN_STATUSES)[number];

/** Whose check a test case result is. */
export const TC_CHECK_ROLES = ['dev', 'client'] as const;
export type TcCheckRole = (typeof TC_CHECK_ROLES)[number];
export const TC_CHECK_RESULTS = ['pass', 'fail', 'clear'] as const;
export type TcCheckResult = (typeof TC_CHECK_RESULTS)[number];

export const POST_TYPES = ['bug', 'opinion', 'question'] as const;
export type PostType = (typeof POST_TYPES)[number];

export const POST_STATUSES = [
  'new',
  'triaged',
  'fixing',
  'retest',
  'reviewing',
  'reviewed',
  'implementing',
  'answered',
  'pending',
  'closed',
] as const;
export type PostStatus = (typeof POST_STATUSES)[number];

/** The phone a post is about; a post may name none. */
export const POST_DEVICES = ['ios', 'android', 'both'] as const;
export type PostDevice = (typeof POST_DEVICES)[number];

/** Why a post was closed, chosen from its type's list (see `RESOLUTIONS_BY_TYPE`). */
export const POST_RESOLUTIONS = [
  'handled_by_data',
  'implemented',
  'declined',
  'merged',
  'fixed',
  'cannot_reproduce',
  'intended',
  'answered',
  'not_needed',
] as const;
export type PostResolution = (typeof POST_RESOLUTIONS)[number];

/**
 * Who a post or comment mentions: person IDs, or `all` for everyone active
 * on the board.
 */
export const MENTION_ALL = 'all';
export const MAX_MENTIONS = 50;
/** A mention as the API takes it: `all` or a person ID (see `ROW_ID`). */
export const MENTION = /^(all|[1-9]\d{0,17})$/;

/** What a notification is about; only mentions so far. */
export const NOTIFICATION_KINDS = ['mention'] as const;
export type NotificationKind = (typeof NOTIFICATION_KINDS)[number];
/** How much of the text a notification shows. */
export const NOTIFICATION_SNIPPET_LENGTH = 120;
export const NOTIFICATION_PAGE_DEFAULT = 50;
export const NOTIFICATION_PAGE_MAX = 100;
/** How many notifications one read call may name. */
export const NOTIFICATION_READ_MAX = 200;

/** Screen IDs are lowercase words joined by hyphens, e.g. `product-list`. */
export const SCREEN_ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;
/** Area and content story IDs take the same form, e.g. `buy-install`. */
export const CONTENT_ID = SCREEN_ID;

/**
 * A key user story: a Korean title, an optional English one and 1-12 screens
 * in order. A screen may come back later in the same story.
 */
export const STORY_TITLE_KO_MAX = 60;
export const STORY_TITLE_EN_MAX = 80;
export const STORY_MAX_STEPS = 12;
/** The storyboard's areas, as the board's content names them. */
export const STORY_AREAS = ['customer', 'admin', 'partner'] as const;
export type StoryArea = (typeof STORY_AREAS)[number];
/** How many stories one reorder may move. */
export const STORY_ORDER_MAX = 200;
export const STORY_POSITION_MAX = 1_000_000;
/** Test case and requirement IDs, e.g. `TC-3.1-E4`, `FR-3.1-007`. */
export const REF_ID = /^[A-Za-z][A-Za-z0-9._-]*$/;
/** Post codes, e.g. `PS-12`. */
export const POST_CODE = /^[A-Z][A-Z0-9]*-[1-9]\d*$/;
/**
 * Numeric row IDs as the API carries them: up to 18 digits, so every one
 * fits a BIGINT column (whose largest value, 9223372036854775807, has 19).
 */
export const ROW_ID = /^[1-9]\d{0,17}$/;

const ONE_MINUTE_MS = 60_000;

/*
 * The board's web server calls the API for every viewer, so many people can
 * share one address. The real limits are per person (one code a minute, five
 * an hour, five misses a code); these only stop a flood from one address.
 */
export const PRD2QA_CODE_THROTTLE = {
  default: { limit: 30, ttl: ONE_MINUTE_MS },
};
export const PRD2QA_VERIFY_THROTTLE = {
  default: { limit: 60, ttl: ONE_MINUTE_MS },
};
export const PRD2QA_BOARD_THROTTLE = {
  default: { limit: 1200, ttl: ONE_MINUTE_MS },
};
/** Making the first admin happens once; a few tries are plenty. */
export const PRD2QA_BOOTSTRAP_THROTTLE = {
  default: { limit: 10, ttl: ONE_MINUTE_MS },
};
