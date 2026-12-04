import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ScreenDetailView } from "@/features/prd2qa/components/detail/ScreenDetailView";
import { getBoardContent } from "@/features/prd2qa/lib/board-content";
import { prd2qaPaths } from "@/features/prd2qa/lib/routes";
import { loadInitial } from "@/features/prd2qa/lib/server-initial";
import {
  getPrd2qaSession,
  readPrd2qaLang,
  requirePrd2qaSession,
} from "@/features/prd2qa/lib/session";
import { buildScreenDetail, pick } from "@/features/prd2qa/lib/view-models";
import type {
  PostSummary,
  ScreenStatusRecord,
  TcCheck,
} from "@/features/prd2qa/types/api";

type Props = {
  params: Promise<{ screenId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

// Like the page, the title reads content only after the session check.
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [session, { screenId }, lang] = await Promise.all([
    getPrd2qaSession(),
    params,
    readPrd2qaLang(),
  ]);
  if (!session) return {};
  const screen = getBoardContent().content.screens.find(
    (candidate) => candidate.id === screenId,
  );
  return { title: screen ? pick(screen.name, lang) : undefined };
}

export default async function ScreenDetailPage({
  params,
  searchParams,
}: Props) {
  const { screenId } = await params;
  const [session, lang, query] = await Promise.all([
    requirePrd2qaSession(prd2qaPaths.screen(screenId)),
    readPrd2qaLang(),
    searchParams,
  ]);
  const { content, srs } = getBoardContent();
  const screen = content.screens.find((candidate) => candidate.id === screenId);
  if (!screen) notFound();

  const [statuses, checks, posts] = await Promise.all([
    loadInitial<ScreenStatusRecord[]>("/screens/status", session.token),
    loadInitial<TcCheck[]>("/tc-checks", session.token, { screenId }),
    loadInitial<PostSummary[]>("/posts", session.token, { screenId }),
  ]);
  const post = Array.isArray(query.post) ? query.post[0] : query.post;

  return (
    <ScreenDetailView
      detail={buildScreenDetail(screen, content, srs, lang)}
      initialStatuses={statuses}
      initialChecks={checks}
      initialPosts={posts}
      initialOpenCode={post}
    />
  );
}
