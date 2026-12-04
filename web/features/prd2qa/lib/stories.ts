import axios from "axios";

import type {
  CreateStoryRequest,
  StoryFields,
  StoryOrderItem,
  StoryRecord,
} from "@/features/prd2qa/types/api";
import type {
  Prd2qaLang,
  StoryboardStory,
} from "@/features/prd2qa/types/content";
import type { ScreenRef } from "@/features/prd2qa/types/view";

/**
 * Key user stories as the storyboard shows them: the content file's stories
 * with the board's changes laid over them, then the stories added on the
 * board, by position. Pure, so the rules are tested on their own.
 */

/** A content story's default position is (its index + 1) × this. */
export const STORY_POSITION_STEP = 10;
export const STORY_TITLE_KO_MAX = 60;
export const STORY_TITLE_EN_MAX = 80;
export const STORY_MAX_STEPS = 12;

export type MergedStory = {
  /** Unique in the area: `base:<content id>` or `row:<board row id>`. */
  key: string;
  /** The board row, once the board has changed this story. */
  rowId: string | null;
  /** The content file story this is; null for a story added on the board. */
  baseId: string | null;
  titleKo: string;
  /** Null shows the Korean title. */
  titleEn: string | null;
  steps: string[];
  /** Smaller first; null (a board story with no place yet) comes last. */
  position: number | null;
};

export function contentPosition(index: number) {
  return (index + 1) * STORY_POSITION_STEP;
}

function byPosition(
  a: { position: number | null; order: number },
  b: { position: number | null; order: number },
) {
  if (a.position !== b.position) {
    if (a.position === null) return 1;
    if (b.position === null) return -1;
    return a.position - b.position;
  }
  return a.order - b.order;
}

/**
 * Lays the area's board rows over its content stories:
 * - a content story's row replaces what it sets (titles go together; a null
 *   field keeps the file's), and a deleted one takes the story off;
 * - rows without a content story are stories added on the board;
 * - everything sorts by position, a content story's default being
 *   (index + 1) × 10; ties keep content order, then the order added.
 * A row for a content story no longer in the file shows nothing.
 */
export function mergeStories(
  base: StoryboardStory[],
  rows: StoryRecord[],
): MergedStory[] {
  const rowOf = new Map(
    rows.flatMap((row) => (row.baseId ? [[row.baseId, row] as const] : [])),
  );
  const merged: (MergedStory & { order: number })[] = [];

  base.forEach((story, index) => {
    const row = rowOf.get(story.id);
    if (row?.deleted) return;
    // The two titles are changed together.
    const title = row?.titleKo
      ? { ko: row.titleKo, en: row.titleEn }
      : { ko: story.title.ko, en: story.title.en || null };
    merged.push({
      key: `base:${story.id}`,
      rowId: row?.id ?? null,
      baseId: story.id,
      titleKo: title.ko,
      titleEn: title.en,
      steps: row?.steps ?? story.steps,
      position: row?.position ?? contentPosition(index),
      order: index,
    });
  });

  rows
    .filter((row) => !row.baseId && !row.deleted)
    .sort((a, b) => Number(a.id) - Number(b.id))
    .forEach((row, index) => {
      if (!row.titleKo || !row.steps) return;
      merged.push({
        key: `row:${row.id}`,
        rowId: row.id,
        baseId: null,
        titleKo: row.titleKo,
        titleEn: row.titleEn,
        steps: row.steps,
        position: row.position,
        order: base.length + index,
      });
    });

  return merged.sort(byPosition).map(({ order: _order, ...story }) => story);
}

/** The English title when there is one, else the Korean one. */
export function storyTitle(
  story: Pick<MergedStory, "titleKo" | "titleEn">,
  lang: Prd2qaLang,
) {
  return lang === "en" ? story.titleEn || story.titleKo : story.titleKo;
}

/** The steps the board still has screens for; a missing one is skipped. */
export function storySteps<T extends ScreenRef>(
  steps: string[],
  screens: ReadonlyMap<string, T>,
): T[] {
  return steps.flatMap((id) => {
    const screen = screens.get(id);
    return screen ? [screen] : [];
  });
}

/**
 * The positions to send when the story at `index` moves by `delta` (−1 up,
 * +1 down): the whole list numbered again 10, 20, …, sending only the
 * stories whose place changed. Empty when the move falls off either end.
 */
export function moveStory(
  stories: MergedStory[],
  index: number,
  delta: -1 | 1,
): StoryOrderItem[] {
  const target = index + delta;
  if (index < 0 || target < 0 || target >= stories.length) return [];
  const next = [...stories];
  [next[index], next[target]] = [next[target], next[index]];

  return next.flatMap((story, at): StoryOrderItem[] => {
    const position = contentPosition(at);
    if (story.position === position) return [];
    if (story.rowId) return [{ id: story.rowId, position }];
    return story.baseId ? [{ baseId: story.baseId, position }] : [];
  });
}

/** Where a new story goes: after the last one. */
export function nextStoryPosition(stories: MergedStory[]) {
  const placed = stories.flatMap((story) =>
    story.position === null ? [] : [story.position],
  );
  return (placed.length > 0 ? Math.max(...placed) : 0) + STORY_POSITION_STEP;
}

/** What a story form holds before it is checked. */
export type StoryDraft = { titleKo: string; titleEn: string; steps: string[] };

export type StoryFormProblem =
  | "titleRequired"
  | "titleTooLong"
  | "titleEnTooLong"
  | "stepsRequired"
  | "tooManySteps";

/** The form's values as the API takes them, or what is wrong with them. */
export function checkStoryDraft(
  draft: StoryDraft,
): { fields: StoryFields } | { problem: StoryFormProblem } {
  const titleKo = draft.titleKo.trim();
  const titleEn = draft.titleEn.trim();
  if (!titleKo) return { problem: "titleRequired" };
  if (titleKo.length > STORY_TITLE_KO_MAX) return { problem: "titleTooLong" };
  if (titleEn.length > STORY_TITLE_EN_MAX) return { problem: "titleEnTooLong" };
  if (draft.steps.length === 0) return { problem: "stepsRequired" };
  if (draft.steps.length > STORY_MAX_STEPS) return { problem: "tooManySteps" };
  return { fields: { titleKo, titleEn: titleEn || null, steps: draft.steps } };
}

export type StorySaveCall =
  | { kind: "update"; id: string; payload: StoryFields }
  | { kind: "create"; payload: CreateStoryRequest };

export type StoryDeleteCall =
  | { kind: "delete"; id: string }
  | { kind: "create"; payload: CreateStoryRequest };

/** The call that saves a story form: change a row, or make one. */
export function storySaveCall(
  area: string,
  story: MergedStory | null,
  fields: StoryFields,
  stories: MergedStory[],
): StorySaveCall {
  if (story?.rowId) return { kind: "update", id: story.rowId, payload: fields };
  if (story?.baseId) {
    return {
      kind: "create",
      payload: { area, baseId: story.baseId, ...fields },
    };
  }
  return {
    kind: "create",
    payload: { area, ...fields, position: nextStoryPosition(stories) },
  };
}

/**
 * The call that deletes a story: by its row, or, for a content story the
 * board has not changed yet, a deleted row made for it.
 */
export function storyDeleteCall(
  area: string,
  story: MergedStory,
): StoryDeleteCall {
  if (story.rowId) return { kind: "delete", id: story.rowId };
  if (!story.baseId) throw new Error("A story has a board row or a content ID");
  return {
    kind: "create",
    payload: { area, baseId: story.baseId, deleted: true },
  };
}

export const STORY_NOT_FOUND = "PRD2QA_STORY_NOT_FOUND";
export const STORY_BUSY = "PRD2QA_STORY_BUSY";

/**
 * What a failed story call means for the person: their session ended, the
 * story was deleted meanwhile, someone else wrote it at the same moment (the
 * list is read again, so trying once more works), or something else.
 */
export function storyFailureOf(
  error: unknown,
): "session" | "gone" | "busy" | "other" {
  if (!axios.isAxiosError(error)) return "other";
  const status = error.response?.status;
  const code = (error.response?.data as { code?: unknown } | undefined)?.code;
  if (status === 401) return "session";
  if (status === 404 && code === STORY_NOT_FOUND) return "gone";
  if (status === 409 && code === STORY_BUSY) return "busy";
  return "other";
}

/** Screens whose name or ID holds the words typed, in their own order. */
export function findScreens<T extends ScreenRef>(screens: T[], query: string) {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return screens;
  return screens.filter((screen) => {
    const haystack = `${screen.name} ${screen.id}`.toLowerCase();
    return words.every((word) => haystack.includes(word));
  });
}
