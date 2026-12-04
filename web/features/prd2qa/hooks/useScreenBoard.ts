"use client";

import { useMemo } from "react";

import { isOpenPost } from "@/features/prd2qa/lib/permissions";
import type {
  PostSummary,
  ScreenStatusRecord,
} from "@/features/prd2qa/types/api";
import type { ScreenStatus } from "@/features/prd2qa/types/content";

/** A screen's open bugs and open opinions; questions are not counted. */
export type OpenIssues = { bugs: number; opinions: number };

const NO_ISSUES: OpenIssues = { bugs: 0, opinions: 0 };

/**
 * A screen's status (the last change, else its content's initialStatus) and
 * its open bug and opinion counts, from the board-wide lists.
 */
export function useScreenBoard(
  statuses: ScreenStatusRecord[] | undefined,
  posts: PostSummary[] | undefined,
) {
  return useMemo(() => {
    const byScreen = new Map(statuses?.map((s) => [s.screenId, s.status]));
    const issues = new Map<string, OpenIssues>();
    for (const post of posts ?? []) {
      if (!post.screenId || !isOpenPost(post)) continue;
      if (post.type !== "bug" && post.type !== "opinion") continue;
      const count = issues.get(post.screenId) ?? { ...NO_ISSUES };
      if (post.type === "bug") count.bugs += 1;
      else count.opinions += 1;
      issues.set(post.screenId, count);
    }
    return {
      statusOf: (screen: { id: string; initialStatus: ScreenStatus }) =>
        byScreen.get(screen.id) ?? screen.initialStatus,
      issuesOf: (screenId: string) => issues.get(screenId) ?? NO_ISSUES,
    };
  }, [statuses, posts]);
}
