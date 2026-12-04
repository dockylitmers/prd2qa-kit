"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";

import { ContentsList } from "@/features/prd2qa/components/detail/ContentsList";
import { RequirementTopics } from "@/features/prd2qa/components/detail/RequirementTopics";
import { ShotPanel } from "@/features/prd2qa/components/detail/ShotPanel";
import { StatusMenu } from "@/features/prd2qa/components/detail/StatusMenu";
import { usePrd2qa } from "@/features/prd2qa/components/Prd2qaProvider";
import {
  PostComposer,
  type PostDraft,
} from "@/features/prd2qa/components/posts/PostComposer";
import { PostList } from "@/features/prd2qa/components/posts/PostList";
import {
  useBoardErrorHandler,
  usePosts,
  useScreenStatuses,
  useSetTcCheck,
  useTcChecks,
} from "@/features/prd2qa/hooks/usePrd2qaBoard";
import { useScreenBoard } from "@/features/prd2qa/hooks/useScreenBoard";
import { isOpenPost } from "@/features/prd2qa/lib/permissions";
import { elementLink } from "@/features/prd2qa/lib/post-links";
import { prd2qaPaths } from "@/features/prd2qa/lib/routes";
import type {
  PostSummary,
  ScreenStatusRecord,
  TcCheck,
  TcCheckRole,
} from "@/features/prd2qa/types/api";
import type {
  Initial,
  ScreenDetailModel,
  TcModel,
} from "@/features/prd2qa/types/view";

export type ScreenDetailViewProps = {
  detail: ScreenDetailModel;
  initialStatuses?: Initial<ScreenStatusRecord[]>;
  initialChecks?: Initial<TcCheck[]>;
  initialPosts?: Initial<PostSummary[]>;
  /** A post to open on arrival (from the discussions page). */
  initialOpenCode?: string;
};

export function ScreenDetailView({
  detail,
  initialStatuses,
  initialChecks,
  initialPosts,
  initialOpenCode,
}: ScreenDetailViewProps) {
  const { text } = usePrd2qa();
  const [activeShot, setActiveShot] = useState(detail.shots[0]?.state);
  const [highlighted, setHighlighted] = useState<number | null>(null);
  // A new draft (from a pencil or a failed TC) opens the form; while it is
  // open, the form repoints the post and keeps what was written by hand.
  const [draft, setDraft] = useState<PostDraft | null>(null);
  const [openCode, setOpenCode] = useState<string | null>(
    initialOpenCode ?? null,
  );
  const discussionRef = useRef<HTMLElement>(null);
  const shotRef = useRef<HTMLElement>(null);
  const statuses = useScreenStatuses(initialStatuses);
  const checks = useTcChecks(detail.id, initialChecks);
  const posts = usePosts({ screenId: detail.id }, initialPosts);
  const setTcCheck = useSetTcCheck(detail.id);
  const handleError = useBoardErrorHandler();
  const board = useScreenBoard(statuses.data, posts.data);

  const shot =
    detail.shots.find((candidate) => candidate.state === activeShot) ??
    detail.shots[0];
  const status = board.statusOf(detail);
  const tabStates = new Set(
    detail.elements.flatMap(
      (element) => element.tabs?.map((t) => t.state) ?? [],
    ),
  );
  const hasHiddenShot =
    detail.shots.length > 1 &&
    detail.shots.some((candidate) => !tabStates.has(candidate.state));
  const checkList = checks.data ?? [];
  const hasOpenBug = (posts.data ?? []).some(
    (post) => post.type === "bug" && isOpenPost(post),
  );
  const canAccept =
    !hasOpenBug &&
    detail.tcs.every((tc) =>
      checkList.some(
        (c) => c.tcId === tc.id && c.role === "client" && c.result === "pass",
      ),
    );

  const openComposer = (next: PostDraft) => {
    setDraft(next);
    requestAnimationFrame(() =>
      discussionRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      }),
    );
  };

  const handleMark = (
    tc: TcModel,
    role: TcCheckRole,
    result: "pass" | "fail" | "clear",
  ) => {
    setTcCheck.mutate(
      { tcId: tc.id, role, result },
      {
        onSuccess: () => {
          if (result !== "fail") return;
          openComposer({
            type: "bug",
            links: [tc.id],
            steps: `${tc.situation} · ${tc.action}`,
            expected: tc.result,
            isFailedTc: true,
          });
        },
        onError: (error) => handleError(error),
      },
    );
  };

  return (
    <div className="mx-auto flex max-w-[1360px] flex-col gap-7 px-4 pt-5 pb-16 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3.5">
        <div className="flex items-center gap-3.5">
          <Link
            href={prd2qaPaths.storyboard(detail.area)}
            aria-label={text.detail.back}
            className="inline-flex size-11 items-center justify-center rounded-[10px] border border-[#D6D3CB] bg-white hover:bg-[#FAF9F6]"
          >
            <ArrowLeft aria-hidden className="size-5" />
          </Link>
          <h1 className="text-[28px] font-bold tracking-tight">
            {detail.name}
          </h1>
        </div>
        <StatusMenu
          screenId={detail.id}
          status={status}
          canAccept={canAccept}
        />
      </div>

      <section
        ref={shotRef}
        aria-label={text.detail.screen}
        className="flex flex-wrap items-start gap-5"
      >
        <ShotPanel
          shot={shot}
          missingReason={detail.missingReason}
          path={detail.path}
          placeholderViewport={detail.placeholderViewport}
          elements={detail.elements}
          highlighted={highlighted}
          alt={shot ? `${detail.name}, ${shot.name}` : detail.name}
          switcher={
            hasHiddenShot
              ? { label: text.detail.shots, shots: detail.shots }
              : undefined
          }
          onPickShot={setActiveShot}
        />
        {detail.elements.length > 0 ? (
          <ContentsList
            elements={detail.elements}
            activeShot={shot?.state}
            highlighted={highlighted}
            onHighlight={setHighlighted}
            onPickShot={setActiveShot}
            onDiscuss={(element) =>
              openComposer({ type: "bug", links: [elementLink(element.no)] })
            }
          />
        ) : null}
      </section>

      <RequirementTopics
        topics={detail.topics}
        checks={checkList}
        isBusy={setTcCheck.isPending}
        onMark={handleMark}
        onDiscuss={(tc) => openComposer({ type: "bug", links: [tc.id] })}
      />

      <section
        ref={discussionRef}
        aria-labelledby="post-h"
        className="flex scroll-mt-4 flex-col gap-2.5"
      >
        <div className="flex items-center gap-2.5">
          <h2 id="post-h" className="text-lg font-bold">
            {text.discussions}
          </h2>
          {draft ? null : (
            <button
              type="button"
              onClick={() => openComposer({ type: "bug", links: [] })}
              className="ml-auto min-h-10 rounded-lg bg-[#1C1B19] px-4 py-1.5 font-semibold text-white"
            >
              {text.post.newPost}
            </button>
          )}
        </div>
        {draft ? (
          <PostComposer
            linkOptions={detail.linkOptions}
            screenId={detail.id}
            draft={draft}
            onCancel={() => setDraft(null)}
            onCreated={(code) => {
              setDraft(null);
              setOpenCode(code);
            }}
          />
        ) : null}
        <PostList
          posts={posts.data ?? []}
          elements={detail.linkOptions.elements}
          onPickElement={(no) => {
            setHighlighted(no);
            shotRef.current?.scrollIntoView({
              behavior: "smooth",
              block: "start",
            });
          }}
          openCode={openCode}
          onToggle={(code) =>
            setOpenCode((current) => (current === code ? null : code))
          }
        />
      </section>
    </div>
  );
}
