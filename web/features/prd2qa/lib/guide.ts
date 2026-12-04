import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { resolvePrd2qaPaths } from "@/features/prd2qa/lib/content-files";
import type { Prd2qaLang } from "@/features/prd2qa/types/content";

const memo = globalThis as typeof globalThis & {
  __prd2qaGuide?: Partial<Record<Prd2qaLang, string | null>>;
};

/**
 * guide.<lang>.md in the content folder; the Korean guide stands in for a
 * missing translation. Null when neither file has any text.
 */
export function readGuide(contentDir: string, lang: Prd2qaLang) {
  const langs: Prd2qaLang[] = lang === "ko" ? ["ko"] : [lang, "ko"];
  for (const candidate of langs) {
    const file = path.join(contentDir, `guide.${candidate}.md`);
    if (!existsSync(file)) continue;
    const markdown = readFileSync(file, "utf8");
    if (markdown.trim()) return markdown;
  }
  return null;
}

/**
 * The board guide from docs/prd2qa, read on the server only after the session
 * check. Production reads each language once, like getBoardContent.
 */
export function getGuide(lang: Prd2qaLang) {
  const isProduction = process.env.NODE_ENV === "production";
  const cached = memo.__prd2qaGuide?.[lang];
  if (isProduction && cached !== undefined) return cached;
  const guide = readGuide(resolvePrd2qaPaths().contentDir, lang);
  if (isProduction) {
    memo.__prd2qaGuide = { ...memo.__prd2qaGuide, [lang]: guide };
  }
  return guide;
}
