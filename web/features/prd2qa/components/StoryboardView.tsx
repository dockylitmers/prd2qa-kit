"use client";

import { type ReactNode, useMemo, useState } from "react";

import { usePrd2qa } from "@/features/prd2qa/components/Prd2qaProvider";
import { ScreenBox } from "@/features/prd2qa/components/ScreenBox";
import { StatusIcon } from "@/features/prd2qa/components/StatusIcon";
import { KeyStories } from "@/features/prd2qa/components/stories/KeyStories";
import {
  usePosts,
  useScreenStatuses,
  useStories,
} from "@/features/prd2qa/hooks/usePrd2qaBoard";
import { useScreenBoard } from "@/features/prd2qa/hooks/useScreenBoard";
import type {
  PostSummary,
  ScreenStatusRecord,
  StoryRecord,
} from "@/features/prd2qa/types/api";
import { SCREEN_STATUSES } from "@/features/prd2qa/types/content";
import type {
  Initial,
  ScreenBoxModel,
  StoryboardAreaModel,
} from "@/features/prd2qa/types/view";
import { cn } from "@/lib/utils";

const NO_STORIES: StoryRecord[] = [];
// Every open post: the boxes count its bugs and opinions.
const OPEN_POSTS = { state: "open" } as const;

export type StoryboardMode = "diagram" | "list";

export type StoryboardViewProps = {
  areas: StoryboardAreaModel[];
  initialArea?: string;
  initialView?: StoryboardMode;
  initialStatuses?: Initial<ScreenStatusRecord[]>;
  initialOpenPosts?: Initial<PostSummary[]>;
  initialStories?: Initial<StoryRecord[]>;
};

// The area and view stay in the address so Back from a screen returns here.
function rememberInAddress(area: string, view: StoryboardMode) {
  const url = new URL(window.location.href);
  url.searchParams.set("area", area);
  if (view === "list") url.searchParams.set("view", "list");
  else url.searchParams.delete("view");
  window.history.replaceState(null, "", url);
}

export function StoryboardView({
  areas,
  initialArea,
  initialView = "diagram",
  initialStatuses,
  initialOpenPosts,
  initialStories,
}: StoryboardViewProps) {
  const { text } = usePrd2qa();
  const [areaId, setAreaId] = useState(
    areas.some((area) => area.id === initialArea) ? initialArea : areas[0]?.id,
  );
  const [view, setView] = useState<StoryboardMode>(initialView);
  const statuses = useScreenStatuses(initialStatuses);
  const openPosts = usePosts(OPEN_POSTS, initialOpenPosts);
  const storyRows = useStories(initialStories).data ?? NO_STORIES;
  const board = useScreenBoard(statuses.data, openPosts.data);
  // A story may pass through another area's screens.
  const screens = useMemo(
    () =>
      new Map(
        areas.flatMap((candidate) =>
          candidate.screens.map((screen) => [screen.id, screen] as const),
        ),
      ),
    [areas],
  );

  const area = areas.find((candidate) => candidate.id === areaId);
  const areaRows = useMemo(
    () => storyRows.filter((row) => row.area === areaId),
    [storyRows, areaId],
  );
  const hasScreens = Boolean(area?.groups.some((g) => g.screens.length > 0));

  const handleArea = (id: string) => {
    setAreaId(id);
    rememberInAddress(id, view);
  };
  const handleView = () => {
    const next = view === "diagram" ? "list" : "diagram";
    setView(next);
    if (areaId) rememberInAddress(areaId, next);
  };

  const box = (screen: ScreenBoxModel, className?: string) => (
    <ScreenBox
      screen={screen}
      status={board.statusOf(screen)}
      openIssues={board.issuesOf(screen.id)}
      className={className}
    />
  );

  return (
    <div className="mx-auto flex max-w-[1360px] flex-col gap-6 px-4 pt-6 pb-14 sm:px-6">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <h1 className="text-[26px] font-bold tracking-tight">
          {text.storyboard}
        </h1>
        <fieldset className="min-w-0 inline-flex rounded-[10px] bg-[#EAE8E1] p-[3px]">
          <legend className="sr-only">{text.storyboardPage.area}</legend>
          {areas.map((candidate) => (
            <button
              key={candidate.id}
              type="button"
              aria-pressed={candidate.id === areaId}
              onClick={() => handleArea(candidate.id)}
              className={cn(
                "min-h-10 rounded-lg px-[18px] py-1.5 font-semibold",
                candidate.id === areaId
                  ? "bg-white"
                  : "bg-transparent hover:bg-white/60",
              )}
            >
              {candidate.name}
            </button>
          ))}
        </fieldset>
        <ul
          aria-label={text.storyboardPage.legend}
          className="flex flex-wrap gap-x-4 gap-y-1.5 lg:ml-auto"
        >
          {SCREEN_STATUSES.map((status) => (
            <li
              key={status}
              className="inline-flex items-center gap-1.5 text-[#2C2B28]"
            >
              <StatusIcon status={status} size={16} />
              {text.status[status]}
            </li>
          ))}
        </ul>
      </div>

      {area ? (
        <KeyStories
          key={area.id}
          area={area}
          rows={areaRows}
          screens={screens}
          renderBox={box}
        />
      ) : null}

      <section aria-labelledby="screens-h" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <h2 id="screens-h" className="text-[17px] font-bold">
            {text.storyboardPage.screens}
          </h2>
          {hasScreens ? (
            <button
              type="button"
              aria-pressed={view === "list"}
              onClick={handleView}
              className="ml-auto min-h-10 rounded-lg border border-[#C9C5BC] bg-white px-3.5 py-1.5 hover:bg-[#FAF9F6]"
            >
              {view === "diagram"
                ? text.storyboardPage.listView
                : text.storyboardPage.diagramView}
            </button>
          ) : null}
        </div>

        {!area || !hasScreens ? (
          <p className="rounded-xl border border-[#E3E1DA] bg-white px-4 py-5 text-[#4D4B46]">
            {text.storyboardPage.empty}
          </p>
        ) : view === "diagram" ? (
          <IaDiagram area={area} renderBox={box} />
        ) : (
          <div className="relative overflow-x-auto pb-2">
            <div className="flex w-max items-start gap-3.5">
              {area.groups.map((group) => (
                <section
                  key={group.id}
                  aria-label={group.name}
                  className="flex w-[214px] flex-none flex-col gap-2 rounded-xl border border-[#E3E1DA] bg-[#FAF9F6] p-3.5"
                >
                  <h3 className="mb-0.5 flex justify-between text-sm font-bold">
                    <span>{group.name}</span>
                    <span className="font-medium text-[#4D4B46]">
                      {group.screens.length}
                    </span>
                  </h3>
                  {group.screens.map((screen) => (
                    <div key={screen.id}>{box(screen)}</div>
                  ))}
                </section>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

const LINE = "border-[#ADA99F]";

/**
 * Area root, then one column per group, joined by lines. One row that
 * scrolls sideways when it does not fit.
 */
function IaDiagram({
  area,
  renderBox,
}: {
  area: StoryboardAreaModel;
  renderBox: (screen: ScreenBoxModel, className?: string) => ReactNode;
}) {
  const groups = area.groups;
  return (
    <div className="relative overflow-x-auto rounded-xl border border-[#E3E1DA] bg-white px-4 pt-[22px] pb-6">
      <div className="flex w-max min-w-full flex-col items-center">
        <div className="rounded-[10px] bg-[#1C1B19] px-[22px] py-2.5 font-bold text-white">
          {area.root}
        </div>
        <div aria-hidden className={cn("h-[22px] border-l-[1.5px]", LINE)} />
        <ul className="flex items-start">
          {groups.map((group, index) => (
            <li
              key={group.id}
              className="relative flex w-[214px] flex-none flex-col px-2.5 pt-[22px]"
            >
              <span
                aria-hidden
                className={cn(
                  "absolute top-0 border-t-[1.5px]",
                  LINE,
                  groups.length === 1 || index === 0 ? "left-1/2" : "left-0",
                  groups.length === 1 || index === groups.length - 1
                    ? "right-1/2"
                    : "right-0",
                )}
              />
              <span
                aria-hidden
                className={cn(
                  "absolute top-0 left-1/2 h-[22px] border-l-[1.5px]",
                  LINE,
                )}
              />
              <div className="rounded-lg border border-[#D6D3CB] bg-[#EFEDE7] px-2.5 py-[9px] text-center font-bold">
                {group.name}
              </div>
              <ul
                aria-label={group.name}
                className="flex flex-col gap-2 pt-3 pl-[22px]"
              >
                {group.screens.map((screen, row) => {
                  const up = row === 0 ? 12 : 8;
                  const isLast = row === group.screens.length - 1;
                  return (
                    <li key={screen.id} className="relative">
                      <span
                        aria-hidden
                        className={cn(
                          "absolute -left-3 border-l-[1.5px]",
                          LINE,
                        )}
                        style={{
                          top: -up,
                          height: isLast
                            ? `calc(50% + ${up}px)`
                            : `calc(100% + ${up}px)`,
                        }}
                      />
                      <span
                        aria-hidden
                        className={cn(
                          "absolute top-1/2 -left-3 w-3 border-t-[1.5px]",
                          LINE,
                        )}
                      />
                      {renderBox(screen)}
                    </li>
                  );
                })}
              </ul>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
