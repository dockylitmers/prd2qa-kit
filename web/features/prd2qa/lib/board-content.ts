import { cache } from "react";

import {
  loadPrd2qaContent,
  loadSrsIndex,
  resolvePrd2qaPaths,
} from "@/features/prd2qa/lib/content-files";
import type { Prd2qaContent } from "@/features/prd2qa/types/content";
import type { SrsIndex } from "@/features/prd2qa/types/srs";

type BoardContent = { content: Prd2qaContent; srs: SrsIndex };

const memo = globalThis as typeof globalThis & {
  __prd2qaBoardContent?: BoardContent;
};

/**
 * docs/prd2qa and docs/srs, read on the server only after the session check.
 * A deployment's files never change, so production reads them once; local
 * development rereads them so content edits show on reload.
 */
export const getBoardContent = cache((): BoardContent => {
  const isProduction = process.env.NODE_ENV === "production";
  if (isProduction && memo.__prd2qaBoardContent) {
    return memo.__prd2qaBoardContent;
  }
  const paths = resolvePrd2qaPaths();
  const { content, problems } = loadPrd2qaContent(paths.contentDir);
  if (problems.length > 0) {
    console.warn(
      `[prd2qa] ${problems.length} content problems; run bun run prd2qa:check`,
    );
  }
  const board = { content, srs: loadSrsIndex(paths.srsDir) };
  if (isProduction) memo.__prd2qaBoardContent = board;
  return board;
});
