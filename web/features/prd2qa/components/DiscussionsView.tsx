"use client";

import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

import { BoardDropdown } from "@/features/prd2qa/components/BoardDropdown";
import { usePrd2qa } from "@/features/prd2qa/components/Prd2qaProvider";
import {
  EditedTag,
  PostStatusPill,
  PostTypeBadge,
} from "@/features/prd2qa/components/posts/PostBadges";
import { PostComposer } from "@/features/prd2qa/components/posts/PostComposer";
import { newestFirst } from "@/features/prd2qa/components/posts/PostList";
import { PostThread } from "@/features/prd2qa/components/posts/PostThread";
import { usePosts } from "@/features/prd2qa/hooks/usePrd2qaBoard";
import { formatKst } from "@/features/prd2qa/lib/format";
import { isOpenPost } from "@/features/prd2qa/lib/permissions";
import { postContent } from "@/features/prd2qa/lib/post-fields";
import { prd2qaPaths } from "@/features/prd2qa/lib/routes";
import type { PostSummary, PostType } from "@/features/prd2qa/types/api";
import type {
  Initial,
  PostLinkOptions,
  ScreenRef,
} from "@/features/prd2qa/types/view";
import { cn } from "@/lib/utils";

const ROW_GRID =
  "grid grid-cols-[76px_70px_minmax(0,1fr)_minmax(0,1.4fr)_150px_150px_112px_20px] items-center gap-3 px-4";
const TYPE_FILTERS: ("all" | PostType)[] = [
  "all",
  "bug",
  "opinion",
  "question",
];
const STATE_FILTERS = ["open", "closed", "all"] as const;
const ALL_SCREENS = "all";

export type StateFilter = (typeof STATE_FILTERS)[number];

export type DiscussionsViewProps = {
  screens: ScreenRef[];
  linkOptionsByScreen: Record<string, PostLinkOptions>;
  initialPosts?: Initial<PostSummary[]>;
};

/** Every post of the project in one list, filtered by type, status and screen. */
export function DiscussionsView({
  screens,
  linkOptionsByScreen,
  initialPosts,
}: DiscussionsViewProps) {
  const { text } = usePrd2qa();
  const posts = usePosts({}, initialPosts);
  const linked = useSearchParams().get("post");
  const [type, setType] = useState<"all" | PostType>("all");
  const [state, setState] = useState<StateFilter>("open");
  const [screen, setScreen] = useState(ALL_SCREENS);
  const [openCode, setOpenCode] = useState<string | null>(linked);
  const [isComposing, setIsComposing] = useState(false);

  const all = posts.data ?? [];

  // A link to a post (`?post=PS-12`) opens it, clearing filters that hide it.
  const [shownLink, setShownLink] = useState<string | null>(null);
  const linkedPost = all.find((post) => post.code === linked);
  if (linked && linkedPost && shownLink !== linked) {
    setShownLink(linked);
    setOpenCode(linked);
    if (!passes(linkedPost, { type, state, screen })) {
      setType("all");
      setState("all");
      setScreen(ALL_SCREENS);
    }
  }
  useEffect(() => {
    if (!shownLink || window.location.hash) return;
    document
      .getElementById(postRowId(shownLink))
      ?.scrollIntoView?.({ block: "start" });
  }, [shownLink]);

  const screenName = new Map(screens.map((s) => [s.id, s.name]));
  const rows = newestFirst(
    all.filter((post) => passes(post, { type, state, screen })),
  );

  return (
    <div className="mx-auto flex max-w-[1360px] flex-col gap-[18px] px-4 pt-6 pb-14 sm:px-6">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <h1 className="text-[26px] font-bold tracking-tight">
          {text.discussions}
        </h1>
        {isComposing ? null : (
          <button
            type="button"
            onClick={() => setIsComposing(true)}
            className="ml-auto min-h-10 rounded-lg bg-[#1C1B19] px-4 py-1.5 font-semibold text-white"
          >
            {text.post.newPost}
          </button>
        )}
      </div>

      {isComposing ? (
        <PostComposer
          screens={screens}
          linkOptionsByScreen={linkOptionsByScreen}
          screenId={screen === ALL_SCREENS ? undefined : screen}
          onCancel={() => setIsComposing(false)}
          onCreated={(code) => {
            setIsComposing(false);
            setOpenCode(code);
          }}
        />
      ) : null}

      <div className="-ml-2 flex flex-wrap items-center gap-x-2 gap-y-1">
        <BoardDropdown
          label={text.discussionsPage.state}
          value={state}
          emptyValue="all"
          onChange={setState}
          options={STATE_FILTERS.map((value) => ({
            value,
            label: text.discussionsPage[value],
          }))}
        />
        <BoardDropdown
          label={text.post.type}
          value={type}
          emptyValue="all"
          onChange={setType}
          options={TYPE_FILTERS.map((value) => ({
            value,
            label:
              value === "all"
                ? text.discussionsPage.all
                : text.post.types[value],
            // As many as that type shows under the other filters now.
            count: all.filter((post) =>
              passes(post, { type: value, state, screen }),
            ).length,
          }))}
        />
        <BoardDropdown
          label={text.post.screen}
          value={screen}
          emptyValue={ALL_SCREENS}
          onChange={setScreen}
          options={[
            { value: ALL_SCREENS, label: text.discussionsPage.allScreens },
            ...screens.map((option) => ({
              value: option.id,
              label: option.name,
            })),
          ]}
        />
      </div>

      <div className="relative overflow-x-auto rounded-xl border border-[#E3E1DA] bg-white">
        <div className="min-w-[1100px]">
          <div
            aria-hidden
            className={`${ROW_GRID} bg-[#F7F6F2] py-2.5 text-[13px] font-semibold text-[#4D4B46]`}
          >
            {text.discussionsPage.head.map((head) => (
              <span key={head}>{head}</span>
            ))}
            <span />
          </div>
          {rows.length === 0 ? (
            <p className="border-t border-[#ECEAE4] px-4 py-[18px] text-[#4D4B46]">
              {all.length === 0 ? text.post.noPosts : text.discussionsPage.none}
            </p>
          ) : (
            <ul>
              {rows.map((post) => {
                const isOpen = post.code === openCode;
                const content = postContent(post);
                return (
                  <li
                    key={post.code}
                    id={postRowId(post.code)}
                    className="scroll-mt-4 border-t border-[#ECEAE4]"
                  >
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => setOpenCode(isOpen ? null : post.code)}
                      className={cn(
                        ROW_GRID,
                        "w-full py-3 text-left",
                        isOpen ? "bg-[#FAF9F6]" : "hover:bg-[#FAF9F6]",
                      )}
                    >
                      <code className="font-mono text-[13px] font-medium">
                        {post.code}
                      </code>
                      <PostTypeBadge type={post.type} />
                      <span className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5">
                        <span className="font-semibold">{post.title}</span>
                        <EditedTag editedAt={post.editedAt} />
                      </span>
                      <span className="line-clamp-2 text-[13px] break-words text-[#4D4B46]">
                        {content}
                      </span>
                      <span>
                        {post.screenId
                          ? (screenName.get(post.screenId) ?? post.screenId)
                          : text.post.noScreen}
                      </span>
                      <PostStatusPill post={post} />
                      <span className="flex flex-col text-[13px] text-[#4D4B46]">
                        <span className="truncate">{post.author.name}</span>
                        {formatKst(post.createdAt) ? (
                          <span>({formatKst(post.createdAt)})</span>
                        ) : null}
                      </span>
                      <ChevronRight
                        aria-hidden
                        className={cn("size-4", isOpen && "rotate-90")}
                      />
                    </button>
                    {isOpen ? (
                      <div className="pl-[90px]">
                        <PostThread
                          code={post.code}
                          elements={
                            post.screenId
                              ? linkOptionsByScreen[post.screenId]?.elements
                              : undefined
                          }
                          toolbarStart={
                            post.screenId ? (
                              <Link
                                href={`${prd2qaPaths.screen(post.screenId)}?post=${encodeURIComponent(post.code)}`}
                                className="font-semibold"
                              >
                                {text.discussionsPage.openScreen} →
                              </Link>
                            ) : undefined
                          }
                        />
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

type Filters = {
  type: "all" | PostType;
  state: StateFilter;
  screen: string;
};

/** Open is every post not closed. */
export function passes(post: PostSummary, { type, state, screen }: Filters) {
  return (
    (type === "all" || post.type === type) &&
    (state === "all" || (state === "open") === isOpenPost(post)) &&
    (screen === ALL_SCREENS || post.screenId === screen)
  );
}

function postRowId(code: string) {
  return `post-${code}`;
}
