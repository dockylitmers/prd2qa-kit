"use client";

import { ChevronRight } from "lucide-react";

import { usePrd2qa } from "@/features/prd2qa/components/Prd2qaProvider";
import {
  EditedTag,
  PostStatusPill,
  PostTypeBadge,
} from "@/features/prd2qa/components/posts/PostBadges";
import { PostThread } from "@/features/prd2qa/components/posts/PostThread";
import { formatKst } from "@/features/prd2qa/lib/format";
import { postContent } from "@/features/prd2qa/lib/post-fields";
import type { PostSummary } from "@/features/prd2qa/types/api";
import type { PostLinkOptions } from "@/features/prd2qa/types/view";
import { cn } from "@/lib/utils";

export type PostListProps = {
  posts: PostSummary[];
  openCode: string | null;
  onToggle: (code: string) => void;
  /** The screen's numbered elements, to name a post's `EL-<no>` link. */
  elements?: PostLinkOptions["elements"];
  /** Points a post's screen element out on the screenshot. */
  onPickElement?: (no: number) => void;
};

/** Newest first, by when each post was written; every post list's order. */
export function newestFirst(posts: PostSummary[]) {
  return [...posts].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/**
 * A screen's posts as rows, by the discussions list's rules: newest first,
 * the text under the title cut to two lines, who and when on two lines.
 * The open one unfolds in place with its whole thread.
 */
export function PostList({
  posts,
  openCode,
  onToggle,
  elements,
  onPickElement,
}: PostListProps) {
  const { text } = usePrd2qa();

  if (posts.length === 0) {
    return (
      <div className="rounded-xl border border-[#E3E1DA] bg-white">
        <p className="px-4 py-[18px] text-[#4D4B46]">{text.post.noPosts}</p>
      </div>
    );
  }

  return (
    <ul className="overflow-hidden rounded-xl border border-[#E3E1DA] bg-white">
      {newestFirst(posts).map((post, index) => {
        const isOpen = post.code === openCode;
        const content = postContent(post);
        const when = formatKst(post.createdAt);
        return (
          <li
            key={post.code}
            className={cn(index > 0 && "border-t border-[#ECEAE4]")}
          >
            <button
              type="button"
              aria-expanded={isOpen}
              onClick={() => onToggle(post.code)}
              className={cn(
                "flex w-full flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3.5 text-left",
                isOpen ? "bg-[#FAF9F6]" : "bg-white hover:bg-[#FAF9F6]",
              )}
            >
              <code className="flex-none font-mono text-[13px] font-medium text-[#3A3935]">
                {post.code}
              </code>
              <PostTypeBadge type={post.type} />
              <span className="flex min-w-0 flex-[1_1_300px] flex-col gap-0.5">
                <span className="flex flex-wrap items-baseline gap-x-1.5">
                  <span className="font-semibold">{post.title}</span>
                  <EditedTag editedAt={post.editedAt} />
                </span>
                {content ? (
                  <span className="line-clamp-2 text-[13px] break-words text-[#6B6862]">
                    {content}
                  </span>
                ) : null}
              </span>
              <PostStatusPill post={post} />
              <span className="flex w-[104px] flex-none flex-col text-[12.5px] text-[#4D4B46]">
                <span className="truncate">{post.author.name}</span>
                {when ? <span>({when})</span> : null}
              </span>
              <ChevronRight
                aria-hidden
                className={cn("size-4 flex-none", isOpen && "rotate-90")}
              />
            </button>
            {isOpen ? (
              <PostThread
                code={post.code}
                elements={elements}
                onPickElement={onPickElement}
              />
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
