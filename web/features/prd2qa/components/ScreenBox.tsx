"use client";

import Link from "next/link";

import { usePrd2qa } from "@/features/prd2qa/components/Prd2qaProvider";
import { StatusIcon } from "@/features/prd2qa/components/StatusIcon";
import type { OpenIssues } from "@/features/prd2qa/hooks/useScreenBoard";
import { prd2qaPaths } from "@/features/prd2qa/lib/routes";
import type { ScreenStatus } from "@/features/prd2qa/types/content";
import type { ScreenRef } from "@/features/prd2qa/types/view";
import { cn } from "@/lib/utils";

export type ScreenBoxProps = {
  screen: ScreenRef;
  status: ScreenStatus;
  /** The screen's open bugs and opinions; none when left out. */
  openIssues?: OpenIssues;
  className?: string;
};

/**
 * The one count a screen box has room for: its open bugs, or its open
 * opinions, or, when it has both, the two together as issues.
 */
function issueBadge({ bugs, opinions }: OpenIssues) {
  if (bugs > 0 && opinions > 0) {
    return { kind: "issues", count: bugs + opinions } as const;
  }
  if (bugs > 0) return { kind: "bugs", count: bugs } as const;
  if (opinions > 0) return { kind: "opinions", count: opinions } as const;
  return null;
}

const BADGE_STYLES = {
  bugs: "bg-[#FBE9E9] text-[#9C1C22]",
  opinions: "bg-[#EFEAFB] text-[#4B2D9E]",
  issues: "bg-[#FBE9E9] text-[#9C1C22]",
} as const;

/** One screen as the storyboard draws it: in stories, the diagram and the list. */
export function ScreenBox({
  screen,
  status,
  openIssues = { bugs: 0, opinions: 0 },
  className,
}: ScreenBoxProps) {
  const { text } = usePrd2qa();
  const statusLabel = text.status[status];
  const badge = issueBadge(openIssues);

  return (
    <Link
      href={prd2qaPaths.screen(screen.id)}
      aria-label={text.screenBox.aria(screen.name, statusLabel, openIssues)}
      className={cn(
        "flex min-h-11 items-center gap-2 rounded-lg border-[1.5px] border-[#1C1B19] bg-white py-2 pr-2.5 pl-3 text-sm text-[#1C1B19] no-underline transition-colors hover:bg-[#FAF9F6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2347B8]",
        className,
      )}
    >
      <span className="min-w-0 flex-1 truncate font-semibold">
        {screen.name}
      </span>
      {badge ? (
        <span
          title={
            badge.kind === "issues"
              ? text.screenBox.breakdown(openIssues)
              : undefined
          }
          className={cn(
            "flex-none rounded-full px-[7px] py-px text-xs font-semibold",
            BADGE_STYLES[badge.kind],
          )}
        >
          {text.screenBox[badge.kind](badge.count)}
        </span>
      ) : null}
      <StatusIcon status={status} className="flex-none" />
    </Link>
  );
}
