import type { Metadata } from "next";

import { StoryboardView } from "@/features/prd2qa/components/StoryboardView";
import { getBoardContent } from "@/features/prd2qa/lib/board-content";
import { prd2qaPaths } from "@/features/prd2qa/lib/routes";
import { loadInitial } from "@/features/prd2qa/lib/server-initial";
import {
  readPrd2qaLang,
  requirePrd2qaSession,
} from "@/features/prd2qa/lib/session";
import { prd2qaText } from "@/features/prd2qa/lib/text";
import { buildStoryboardAreas } from "@/features/prd2qa/lib/view-models";
import type {
  PostSummary,
  ScreenStatusRecord,
  StoryRecord,
} from "@/features/prd2qa/types/api";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

type Props = {
  searchParams: SearchParams;
};

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export async function generateMetadata(): Promise<Metadata> {
  return { title: prd2qaText[await readPrd2qaLang()].storyboard };
}

export default async function StoryboardPage({ searchParams }: Props) {
  const [session, lang, params] = await Promise.all([
    requirePrd2qaSession(prd2qaPaths.storyboard()),
    readPrd2qaLang(),
    searchParams,
  ]);
  const { content } = getBoardContent();
  const [statuses, openPosts, stories] = await Promise.all([
    loadInitial<ScreenStatusRecord[]>("/screens/status", session.token),
    loadInitial<PostSummary[]>("/posts", session.token, { state: "open" }),
    loadInitial<StoryRecord[]>("/stories", session.token),
  ]);

  return (
    <StoryboardView
      areas={buildStoryboardAreas(content, lang)}
      initialArea={first(params.area)}
      initialView={first(params.view) === "list" ? "list" : "diagram"}
      initialStatuses={statuses}
      initialOpenPosts={openPosts}
      initialStories={stories}
    />
  );
}
