import path from "node:path";

/** The address content files name shots by: `/prd2qa/shots/<…>.webp`. */
export const PRD2QA_SHOTS_URL = "/prd2qa/shots/";

// Screen ids and shot states only: no dot or hidden segment, no separator.
const SHOT_SEGMENT = /^[A-Za-z0-9_-][A-Za-z0-9._-]*$/;
const SHOT_EXTENSION = ".webp";

/**
 * The file under docs/prd2qa/shots that a shot address names, from its path
 * segments after /prd2qa/shots, or null for anything that is not a webp
 * file inside that folder.
 */
export function resolveShotFile(shotsDir: string, segments: string[]) {
  if (
    segments.length === 0 ||
    !segments.every((segment) => SHOT_SEGMENT.test(segment)) ||
    !segments.at(-1)?.endsWith(SHOT_EXTENSION)
  ) {
    return null;
  }
  const root = path.resolve(shotsDir);
  const file = path.resolve(root, ...segments);
  return file.startsWith(`${root}${path.sep}`) ? file : null;
}

/** The file a content file's shot address (`/prd2qa/shots/…`) names. */
export function shotFileForUrl(shotsDir: string, url: string) {
  if (!url.startsWith(PRD2QA_SHOTS_URL)) return null;
  return resolveShotFile(
    shotsDir,
    url.slice(PRD2QA_SHOTS_URL.length).split("/"),
  );
}
