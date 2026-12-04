"use client";

import Link from "next/link";

import {
  useAllPosts,
  useMentionable,
} from "@/features/prd2qa/hooks/usePrd2qaBoard";
import { ALL_MENTION, splitMentions } from "@/features/prd2qa/lib/mentions";
import { prd2qaPaths } from "@/features/prd2qa/lib/routes";
import type { MentionTarget } from "@/features/prd2qa/types/api";
import { cn } from "@/lib/utils";

const TITLE_LENGTH = 30;
const CHIP = "rounded bg-[#E8EEFB] px-0.5 font-semibold text-[#1F3E9E]";

export type MentionTextProps = {
  text: string;
  /** Who the text calls on, as saved: people's IDs or `all`. */
  mentions?: MentionTarget[] | null;
  className?: string;
};

function shorten(title: string) {
  return title.length > TITLE_LENGTH
    ? `${title.slice(0, TITLE_LENGTH)}…`
    : title;
}

/**
 * A saved text with the `@name`s and `@전체` it mentions as chips and each
 * `#PS-12` of a post that exists as a link to it, its title beside it.
 */
export function MentionText({ text, mentions, className }: MentionTextProps) {
  const ids = (mentions ?? []).filter((target) => target !== ALL_MENTION);
  const people = useMentionable(ids.length > 0);
  const posts = useAllPosts(text.includes("#"));

  const known = people.data ?? [];
  const titles = new Map((posts.data ?? []).map((p) => [p.code, p.title]));
  const segments = splitMentions(text, {
    names: known.map((person) => person.name),
    mentioned: new Set(
      known
        .filter((person) => ids.includes(person.id))
        .map((person) => person.name),
    ),
    hasAll: (mentions ?? []).includes(ALL_MENTION),
    postCodes: new Set(titles.keys()),
  });

  return (
    <span className={cn("whitespace-pre-wrap break-words", className)}>
      {segments.map((segment, index) => {
        const key = `${index}-${segment.kind}`;
        if (segment.kind === "text") return segment.text;
        if (segment.kind === "post") {
          return (
            <PostReference
              key={key}
              code={segment.code}
              label={segment.text}
              title={titles.get(segment.code) ?? ""}
            />
          );
        }
        return (
          <span key={key} className={CHIP}>
            {segment.text}
          </span>
        );
      })}
    </span>
  );
}

export type PostReferenceProps = {
  code: string;
  /** What the link says: `#PS-12` in a text, `PS-12` on a timeline line. */
  label: string;
  /** Shown shortened beside the link, and in full over it. */
  title?: string | null;
  /** Opens the post at this comment of it. */
  commentId?: string | null;
};

/** A link that opens a post, its title beside it. */
export function PostReference({
  code,
  label,
  title,
  commentId,
}: PostReferenceProps) {
  return (
    <span>
      <Link
        href={prd2qaPaths.post(code, commentId)}
        title={title ?? undefined}
        className="font-mono text-[0.95em] font-medium text-[#2347B8] no-underline hover:underline"
      >
        {label}
      </Link>
      {title ? (
        <span className="text-[13px] text-[#6B6862]"> {shorten(title)}</span>
      ) : null}
    </span>
  );
}
