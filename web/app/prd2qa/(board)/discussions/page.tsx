import type { Metadata } from "next";

import { DiscussionsView } from "@/features/prd2qa/components/DiscussionsView";
import { getBoardContent } from "@/features/prd2qa/lib/board-content";
import { prd2qaPaths } from "@/features/prd2qa/lib/routes";
import { loadInitial } from "@/features/prd2qa/lib/server-initial";
import {
  readPrd2qaLang,
  requirePrd2qaSession,
} from "@/features/prd2qa/lib/session";
import { prd2qaText } from "@/features/prd2qa/lib/text";
import {
  buildPostLinkOptions,
  buildScreenOptions,
} from "@/features/prd2qa/lib/view-models";
import type { PostSummary } from "@/features/prd2qa/types/api";

export async function generateMetadata(): Promise<Metadata> {
  return { title: prd2qaText[await readPrd2qaLang()].discussions };
}

export default async function DiscussionsPage() {
  const [session, lang] = await Promise.all([
    requirePrd2qaSession(prd2qaPaths.discussions),
    readPrd2qaLang(),
  ]);
  const { content, srs } = getBoardContent();
  const posts = await loadInitial<PostSummary[]>("/posts", session.token);
  const linkOptionsByScreen = Object.fromEntries(
    content.screens.map((screen) => [
      screen.id,
      buildPostLinkOptions(screen, srs, lang),
    ]),
  );

  return (
    <DiscussionsView
      screens={buildScreenOptions(content, lang)}
      linkOptionsByScreen={linkOptionsByScreen}
      initialPosts={posts}
    />
  );
}
