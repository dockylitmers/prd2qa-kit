"use client";

import Link from "next/link";
import { useMemo } from "react";

import { usePrd2qa } from "@/features/prd2qa/components/Prd2qaProvider";
import { useStories } from "@/features/prd2qa/hooks/usePrd2qaBoard";
import { prd2qaPaths } from "@/features/prd2qa/lib/routes";
import { mergeStories, storyTitle } from "@/features/prd2qa/lib/stories";
import type { StoryRecord } from "@/features/prd2qa/types/api";
import type { StoryboardStory } from "@/features/prd2qa/types/content";
import type { Initial } from "@/features/prd2qa/types/view";

const NO_STORIES: StoryRecord[] = [];

export type PrdStoriesProps = {
  area: string;
  /** The area's stories in the content file. */
  base: StoryboardStory[];
  initialStories?: Initial<StoryRecord[]>;
};

/**
 * The PRD's key user stories, the same as the storyboard's: the content
 * file's stories with the board's changes laid over them, read from the
 * same query, so a change made on the storyboard shows here too.
 */
export function PrdStories({ area, base, initialStories }: PrdStoriesProps) {
  const { lang, text } = usePrd2qa();
  const rows = useStories(initialStories).data ?? NO_STORIES;
  const stories = useMemo(
    () =>
      mergeStories(
        base,
        rows.filter((row) => row.area === area),
      ),
    [base, rows, area],
  );

  if (stories.length === 0) return null;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="mr-1 font-semibold">{text.storyboard}</span>
      <ul aria-label={text.prdPage.story} className="contents">
        {stories.map((story) => (
          <li key={story.key} className="contents">
            <Link
              href={prd2qaPaths.storyboard(area)}
              className="inline-flex min-h-9 items-center rounded-full border border-[#C9C5BC] bg-white px-3 py-1 text-[#1C1B19] no-underline hover:bg-[#FAF9F6]"
            >
              {storyTitle(story, lang)}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
