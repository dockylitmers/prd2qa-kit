import type { Prisma } from '@prisma/client';
import { PRD2QA_PROJECT_KEY } from './prd2qa.constants';

/** The event a post gets when another post's text or comment mentions it. */
export const REFERENCED_EVENT = 'referenced';

// A `#` counts only at the start of a word, as the board's web reads it: a
// line start, a space or an opening bracket. That keeps `a#PS-1` and the
// `#` inside an address plain text.
const OPENER = /[\s([{（「『<]/;
const REFERENCE = /#([A-Za-z]+)-(\d+)/g;
// Korean puts 와, 에서 or 는 right after the number (`#PS-4와`); only a Latin
// letter, a digit or `_` there makes the code part of a longer word.
const CODE_CHAR = /[A-Za-z0-9_]/;

/**
 * The post codes a text mentions as `#PS-12`, each once in the order first
 * written: `#` at the start of a word, the project key in any case, a
 * hyphen and the number. Codes of other project keys are left out; whether
 * a post has the code is for the caller to check.
 */
export function readPostReferences(
  text: string,
  projectKey = PRD2QA_PROJECT_KEY,
): string[] {
  const codes = new Set<string>();
  for (const match of text.matchAll(REFERENCE)) {
    const at = match.index;
    if (at > 0 && !OPENER.test(text[at - 1] ?? '')) continue;
    const next = text[at + match[0].length];
    if (next !== undefined && CODE_CHAR.test(next)) continue;
    if (match[1].toUpperCase() !== projectKey) continue;
    codes.add(`${projectKey}-${match[2]}`);
  }
  return [...codes];
}

/** The fields of a post's own text that can mention other posts. */
export const POST_TEXT_FIELDS = [
  'body',
  'steps',
  'expected',
  'actual',
] as const;

/** A post's own text that can mention other posts: body and bug fields. */
export function postText(post: {
  body: string;
  steps?: string | null;
  expected?: string | null;
  actual?: string | null;
}): string {
  return [post.body, post.steps, post.expected, post.actual]
    .filter((part): part is string => Boolean(part))
    .join('\n');
}

/**
 * A `referenced` event's data as stored: the code of the post that mentions
 * this one and, when the mention is in a comment, that comment's ID.
 */
export type StoredReference = { code: string; commentId: string | null };

/** Stored reference data; anything else reads as none. */
export function readReference(
  value: Prisma.JsonValue | undefined,
): StoredReference | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const { code, commentId } = value as Record<string, unknown>;
  if (typeof code !== 'string') return null;
  return {
    code,
    commentId: typeof commentId === 'string' ? commentId : null,
  };
}
