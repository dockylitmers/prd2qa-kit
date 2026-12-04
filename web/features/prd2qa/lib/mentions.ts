import type {
  MentionablePerson,
  MentionTarget,
  PostSummary,
} from "@/features/prd2qa/types/api";

/** What the API takes for "everyone" in `mentions`. */
export const ALL_MENTION = "all";
/** Words that call on everyone after `@`, in either board language. */
export const ALL_WORDS = ["전체", "all"] as const;
export const MAX_SUGGESTIONS = 8;
/** The API takes this many mentions on one post or comment. */
export const MAX_MENTIONS = 50;

const MAX_QUERY = 40;
// A trigger counts only at the start of a word: a line start, a space or an
// opening bracket. That keeps the `@` inside an email address plain text.
const OPENER = /[\s([{（「『<]/;
const WORD_CHAR = /[\p{L}\p{N}_]/u;
const POST_CODE = /^([A-Za-z]+-\d+)/;
// Korean puts 와, 에서 or 는 right after a post code (`#PS-4와`); only a Latin
// letter, a digit or `_` there makes the code part of a longer word. The API
// reads `#PS-12` the same way for the mentioned post's timeline.
const CODE_CHAR = /[A-Za-z0-9_]/;

export type MentionChar = "@" | "#";

/** The `@` or `#` the caret is typing after, and what follows it so far. */
export type MentionTrigger = {
  char: MentionChar;
  /** Where the `@` or `#` is in the text. */
  start: number;
  query: string;
};

export type PersonSuggestion =
  | { kind: "all" }
  | { kind: "person"; person: MentionablePerson };

export type MentionablePost = Pick<PostSummary, "code" | "title" | "type">;

function opensWord(text: string, index: number) {
  return index === 0 || OPENER.test(text[index - 1] ?? "");
}

function endsWord(text: string, index: number) {
  return index >= text.length || !WORD_CHAR.test(text[index] ?? "");
}

/**
 * The trigger the caret is in, if any: the nearest `@` or `#` before the
 * caret with no space between, at the start of a word.
 */
export function findTrigger(
  value: string,
  caret: number,
): MentionTrigger | null {
  for (let i = caret - 1; i >= 0 && caret - i <= MAX_QUERY + 1; i--) {
    const char = value[i];
    if (char === "@" || char === "#") {
      if (!opensWord(value, i)) return null;
      return { char, start: i, query: value.slice(i + 1, caret) };
    }
    if (/\s/.test(char ?? "")) return null;
  }
  return null;
}

/**
 * Whom `@<query>` can mean, at most eight: everyone first when the query
 * fits, then people whose name holds it or whose ID starts with it. Names
 * and IDs that start with the query come before the rest.
 */
export function matchPeople(
  people: MentionablePerson[],
  query: string,
): PersonSuggestion[] {
  const q = query.toLowerCase();
  const fitsAll = ALL_WORDS.some((word) => word.startsWith(q));
  const starts: PersonSuggestion[] = [];
  const holds: PersonSuggestion[] = [];
  for (const person of people) {
    const name = person.name.toLowerCase();
    const handle = person.handle.toLowerCase();
    if (name.startsWith(q) || handle.startsWith(q)) {
      starts.push({ kind: "person", person });
    } else if (name.includes(q)) {
      holds.push({ kind: "person", person });
    }
  }
  return [
    ...(fitsAll ? [{ kind: "all" } as const] : []),
    ...starts,
    ...holds,
  ].slice(0, MAX_SUGGESTIONS);
}

/** Posts `#<query>` can mean: by number or code start, or in the title. */
export function matchPosts(
  posts: MentionablePost[],
  query: string,
  exceptCode?: string,
): MentionablePost[] {
  const q = query.toLowerCase();
  return posts
    .filter((post) => post.code !== exceptCode)
    .filter((post) => {
      const code = post.code.toLowerCase();
      const no = code.split("-").pop() ?? "";
      return (
        no.startsWith(q) ||
        code.startsWith(q) ||
        post.title.toLowerCase().includes(q)
      );
    })
    .slice(0, MAX_SUGGESTIONS);
}

/**
 * Puts `@name ` or `#PS-12 ` where the trigger is, and says where the caret
 * goes: right after the one space that follows. Picked in the middle of a
 * word (`@do|cky`), the rest of the word is replaced too.
 */
export function insertMention(
  value: string,
  trigger: MentionTrigger,
  caret: number,
  token: string,
) {
  const before = value.slice(0, trigger.start);
  let end = caret;
  while (end < value.length && !/\s/.test(value[end] ?? "")) end += 1;
  const rest = value.slice(end);
  const inserted = `${trigger.char}${token} `;
  return {
    value: before + inserted + (rest.startsWith(" ") ? rest.slice(1) : rest),
    caret: before.length + inserted.length,
  };
}

function longestFirst(words: Iterable<string>) {
  return [...new Set(words)]
    .filter(Boolean)
    .sort((a, b) => b.length - a.length);
}

/**
 * The longest word that follows the `@` at `at`, whatever comes after it:
 * Korean puts 님 or 께 right after a name (`@홍길동님`). Only the English
 * `all` needs a word end, so that `@allison` does not call on everyone.
 */
function wordAfter(text: string, at: number, sorted: string[]) {
  return sorted.find(
    (word) =>
      text.startsWith(word, at + 1) &&
      (word !== "all" || endsWord(text, at + 1 + word.length)),
  );
}

/** Each `@` that opens a word, with the longest of `words` after it. */
export function readMentions(text: string, words: Iterable<string>) {
  const sorted = longestFirst(words);
  const found: { at: number; word: string }[] = [];
  for (let at = text.indexOf("@"); at !== -1; at = text.indexOf("@", at + 1)) {
    if (!opensWord(text, at)) continue;
    const word = wordAfter(text, at, sorted);
    if (word) found.push({ at, word });
  }
  return found;
}

/**
 * The `mentions` a post or comment sends: everyone for `@전체`/`@all`, and
 * each person whose name is the longest one after an `@` in the text. A
 * name two people share counts only for the one picked from the list.
 */
export function collectMentions(
  texts: string[],
  people: MentionablePerson[],
  picked: ReadonlySet<string>,
): MentionTarget[] {
  const said = new Set(
    readMentions(texts.join("\n"), [
      ...ALL_WORDS,
      ...people.map((person) => person.name),
    ]).map((found) => found.word),
  );
  const sharedNames = new Map<string, number>();
  for (const person of people) {
    sharedNames.set(person.name, (sharedNames.get(person.name) ?? 0) + 1);
  }
  const mentions: MentionTarget[] = ALL_WORDS.some((word) => said.has(word))
    ? [ALL_MENTION]
    : [];
  for (const person of people) {
    if (!said.has(person.name)) continue;
    if (picked.has(person.id) || sharedNames.get(person.name) === 1) {
      mentions.push(person.id);
    }
  }
  return mentions.slice(0, MAX_MENTIONS);
}

/**
 * Saved mentions of people who are no longer active, still to be sent when
 * a post is changed: each one whose name is known and still the longest
 * after an `@`, and each one whose name is not known (it cannot be checked).
 */
export function keptMentions(
  saved: MentionTarget[],
  texts: string[],
  active: MentionablePerson[],
  knownNames: ReadonlyMap<string, string>,
): MentionTarget[] {
  const activeIds = new Set(active.map((person) => person.id));
  const gone = saved.filter(
    (target) => target !== ALL_MENTION && !activeIds.has(target),
  );
  const said = new Set(
    readMentions(texts.join("\n"), [
      ...ALL_WORDS,
      ...active.map((person) => person.name),
      ...gone.flatMap((id) => knownNames.get(id) ?? []),
    ]).map((found) => found.word),
  );
  return gone.filter((id) => {
    const name = knownNames.get(id);
    return name === undefined || said.has(name);
  });
}

export type MentionSegment =
  | { kind: "text"; text: string }
  | { kind: "person"; text: string }
  | { kind: "all"; text: string }
  | { kind: "post"; text: string; code: string };

type SplitOptions = {
  /** Every name an `@` can stand for, to find the longest one. */
  names: string[];
  /** Of those, the names the text mentions: only these become chips. */
  mentioned: ReadonlySet<string>;
  /** The text mentions everyone. */
  hasAll: boolean;
  /** Codes of the posts that exist. */
  postCodes: ReadonlySet<string>;
};

/**
 * Cuts a saved text into plain runs, the `@name`s and `@전체` it mentions
 * and the `#PS-12`s of posts that exist, to show those as chips and links.
 * An `@` stands for the longest name after it, as when the text was sent.
 */
export function splitMentions(
  text: string,
  { names, mentioned, hasAll, postCodes }: SplitOptions,
): MentionSegment[] {
  const sorted = longestFirst([...ALL_WORDS, ...names]);
  const segments: MentionSegment[] = [];
  let plain = "";
  const flush = () => {
    if (plain) segments.push({ kind: "text", text: plain });
    plain = "";
  };

  let i = 0;
  while (i < text.length) {
    const char = text[i];
    const found =
      opensWord(text, i) && (char === "@" || char === "#")
        ? char === "#"
          ? readPost(text, i, postCodes)
          : readPerson(text, i, sorted, mentioned, hasAll)
        : null;
    if (found) {
      flush();
      segments.push(found);
      i += found.text.length;
      continue;
    }
    plain += char;
    i += 1;
  }
  flush();
  return segments;
}

function readPerson(
  text: string,
  at: number,
  sorted: string[],
  mentioned: ReadonlySet<string>,
  hasAll: boolean,
): MentionSegment | null {
  const word = wordAfter(text, at, sorted);
  if (!word) return null;
  if ((ALL_WORDS as readonly string[]).includes(word)) {
    return hasAll ? { kind: "all", text: `@${word}` } : null;
  }
  return mentioned.has(word) ? { kind: "person", text: `@${word}` } : null;
}

function readPost(
  text: string,
  at: number,
  postCodes: ReadonlySet<string>,
): MentionSegment | null {
  const code = POST_CODE.exec(text.slice(at + 1))?.[1];
  if (!code || CODE_CHAR.test(text[at + 1 + code.length] ?? "")) return null;
  const known = [...postCodes].find(
    (candidate) => candidate.toLowerCase() === code.toLowerCase(),
  );
  return known ? { kind: "post", text: `#${code}`, code: known } : null;
}
