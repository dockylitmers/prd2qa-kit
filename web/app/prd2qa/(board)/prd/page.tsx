import type { Metadata } from "next";

import { PrdView } from "@/features/prd2qa/components/PrdView";
import { getBoardContent } from "@/features/prd2qa/lib/board-content";
import { prd2qaPaths } from "@/features/prd2qa/lib/routes";
import { loadInitial } from "@/features/prd2qa/lib/server-initial";
import {
  readPrd2qaLang,
  requirePrd2qaSession,
} from "@/features/prd2qa/lib/session";
import { prd2qaText } from "@/features/prd2qa/lib/text";
import { buildPrd } from "@/features/prd2qa/lib/view-models";
import type { StoryRecord } from "@/features/prd2qa/types/api";

export const metadata: Metadata = { title: "PRD" };

export default async function PrdPage() {
  const [session, lang] = await Promise.all([
    requirePrd2qaSession(prd2qaPaths.prd),
    readPrd2qaLang(),
  ]);
  const { content } = getBoardContent();
  const stories = await loadInitial<StoryRecord[]>("/stories", session.token);

  return (
    <PrdView
      prd={buildPrd(content, lang)}
      text={prd2qaText[lang]}
      initialStories={stories}
    />
  );
}
