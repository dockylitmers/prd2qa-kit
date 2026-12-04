import type { PostLinkOptions } from "@/features/prd2qa/types/view";

/** The API's limit on the IDs one post links. */
export const MAX_POST_LINKS = 20;

// A screen item of the post's own screen, by its number there.
const ELEMENT_LINK = /^EL-(\d+)$/;

export function elementLink(no: number) {
  return `EL-${no}`;
}

export function elementNoOf(link: string): number | null {
  const match = ELEMENT_LINK.exec(link);
  return match ? Number(match[1]) : null;
}

export type ReadPostLinks = {
  /** The screen item the post is about, when its screen has that number. */
  element: { no: number; label: string } | null;
  /** TC and requirement IDs, in the post's order. */
  ids: string[];
};

/**
 * A post's links as the board shows them: its screen item, if any, and the
 * IDs it points at. An item number the screen does not have is dropped.
 */
export function readPostLinks(
  links: string[],
  elements: PostLinkOptions["elements"] = [],
): ReadPostLinks {
  let element: ReadPostLinks["element"] = null;
  const ids: string[] = [];
  for (const link of links) {
    const no = elementNoOf(link);
    if (no === null) {
      ids.push(link);
      continue;
    }
    const known = elements.find((candidate) => candidate.no === no);
    if (known && !element) element = known;
  }
  return { element, ids };
}
