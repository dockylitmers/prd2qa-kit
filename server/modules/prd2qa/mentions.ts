import type { Prisma } from '@prisma/client';
import { MENTION_ALL, NOTIFICATION_SNIPPET_LENGTH } from './prd2qa.constants';

/**
 * Mentions as a post or comment keeps them: person IDs as strings, or
 * `all`, each once, in the order first given.
 */
export function normalizeMentions(values: readonly string[]): string[] {
  return [...new Set(values.map((value) => value.trim()))];
}

/** Mentions as stored; anything but a list of strings reads as none. */
export function readMentions(value: Prisma.JsonValue | undefined): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string')
    : [];
}

/** Whether two mention lists name the same people, whatever the order. */
export function sameMentions(
  a: readonly string[],
  b: readonly string[],
): boolean {
  const left = new Set(a);
  const right = new Set(b);
  return left.size === right.size && [...left].every((item) => right.has(item));
}

/** The person IDs a list names, without `all`. */
export function mentionedPersonIds(mentions: readonly string[]): string[] {
  return mentions.filter((mention) => mention !== MENTION_ALL);
}

/**
 * What a notification shows of the text: the first characters with runs of
 * spaces and line breaks as one space.
 */
export function snippetOf(text: string): string {
  const flat = text.replace(/\s+/g, ' ').trim();
  return Array.from(flat).slice(0, NOTIFICATION_SNIPPET_LENGTH).join('');
}
