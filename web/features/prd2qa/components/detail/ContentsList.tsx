"use client";

import { ArrowRight, PanelTop, SquarePen } from "lucide-react";
import Link from "next/link";

import { usePrd2qa } from "@/features/prd2qa/components/Prd2qaProvider";
import { prd2qaPaths } from "@/features/prd2qa/lib/routes";
import type { ElementModel } from "@/features/prd2qa/types/view";
import { cn } from "@/lib/utils";

export type ContentsListProps = {
  elements: ElementModel[];
  activeShot?: string;
  highlighted: number | null;
  onHighlight: (no: number | null) => void;
  onPickShot: (state: string) => void;
  /** Opens a new post on this screen with the element picked. */
  onDiscuss?: (element: ElementModel) => void;
};

function NumberBadge({ no, isOn }: { no: number; isOn: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex size-[22px] flex-none items-center justify-center rounded-full text-xs font-bold text-white",
        isOn ? "bg-[#2347B8]" : "bg-[#1C1B19]",
      )}
    >
      {no}
    </span>
  );
}

/**
 * The screen's elements, by name only: moves lead to that screen's detail,
 * tabs switch the screenshot, the rest just name the element. Each ends
 * with a button to write about it, like a TC row.
 */
export function ContentsList({
  elements,
  activeShot,
  highlighted,
  onHighlight,
  onPickShot,
  onDiscuss,
}: ContentsListProps) {
  const { text } = usePrd2qa();

  return (
    <div className="flex max-w-full flex-[1_1_280px] flex-col gap-3 lg:max-w-80">
      <h2 className="text-[17px] font-bold">{text.detail.contents}</h2>
      <ol className="flex flex-col gap-1.5">
        {elements.map((element) => {
          const isOn = highlighted === element.no;
          const frame = cn(
            "rounded-lg border",
            isOn
              ? "border-[#2347B8] bg-[#EEF2FC]"
              : "border-[#E3E1DA] bg-white",
          );
          const hover = {
            onMouseEnter: () => onHighlight(element.no),
            onMouseLeave: () => onHighlight(null),
            onFocus: () => onHighlight(element.no),
            onBlur: () => onHighlight(null),
          };
          const discuss = onDiscuss ? (
            <button
              type="button"
              aria-label={text.detail.discussElement(
                `${element.no} ${element.label}`,
              )}
              title={text.detail.discussElement(element.label)}
              onClick={() => onDiscuss(element)}
              onFocus={hover.onFocus}
              onBlur={hover.onBlur}
              className="inline-flex size-10 flex-none items-center justify-center rounded-lg text-[#3A3935] hover:bg-[#EFEDE7]"
            >
              <SquarePen aria-hidden className="size-[18px]" />
            </button>
          ) : null;

          if (element.kind === "nav" && element.to) {
            return (
              <li
                key={element.no}
                className={cn(
                  frame,
                  "flex min-h-11 items-center pr-0.5 hover:border-[#2347B8]",
                )}
                onMouseEnter={hover.onMouseEnter}
                onMouseLeave={hover.onMouseLeave}
              >
                <Link
                  href={prd2qaPaths.screen(element.to.id)}
                  aria-label={`${element.label}, ${text.detail.goTo(element.to.name)}`}
                  className="flex min-h-11 min-w-0 flex-1 items-center gap-2.5 py-1.5 pr-1.5 pl-2.5 text-[#1C1B19] no-underline"
                  onFocus={hover.onFocus}
                  onBlur={hover.onBlur}
                >
                  <NumberBadge no={element.no} isOn={isOn} />
                  <span className="flex-1 font-medium">{element.label}</span>
                  <ArrowRight aria-hidden className="size-5 text-[#2347B8]" />
                </Link>
                {discuss}
              </li>
            );
          }

          if (element.kind === "tab" && element.tabs) {
            return (
              <li
                key={element.no}
                className={cn(
                  frame,
                  "flex flex-col gap-1.5 pt-0.5 pr-0.5 pb-2.5 pl-2.5",
                )}
                onMouseEnter={hover.onMouseEnter}
                onMouseLeave={hover.onMouseLeave}
              >
                <div className="flex min-h-10 items-center gap-2.5">
                  <NumberBadge no={element.no} isOn={isOn} />
                  <span className="flex-1 font-medium">{element.label}</span>
                  <PanelTop aria-hidden className="size-5 text-[#4D4B46]" />
                  {discuss}
                </div>
                <fieldset className="min-w-0 flex flex-wrap gap-1.5 pl-8">
                  <legend className="sr-only">{element.label}</legend>
                  {element.tabs.map((tab) => {
                    const isActive = tab.state === activeShot;
                    return (
                      <button
                        key={tab.state}
                        type="button"
                        aria-pressed={isActive}
                        disabled={!tab.hasShot}
                        onClick={() => onPickShot(tab.state)}
                        onFocus={hover.onFocus}
                        onBlur={hover.onBlur}
                        className={cn(
                          "min-h-[34px] rounded-full border-[1.5px] px-[11px] py-[3px] text-[13px]",
                          isActive
                            ? "border-[#1C1B19] bg-[#1C1B19] text-white"
                            : tab.hasShot
                              ? "border-[#1C1B19] bg-white hover:bg-[#FAF9F6]"
                              : "border-[#D6D3CB] bg-white text-[#8A877F]",
                        )}
                      >
                        {tab.name}
                      </button>
                    );
                  })}
                </fieldset>
              </li>
            );
          }

          return (
            <li
              key={element.no}
              className={cn(
                frame,
                "flex min-h-11 items-center gap-2.5 py-0.5 pr-0.5 pl-2.5",
              )}
              onMouseEnter={hover.onMouseEnter}
              onMouseLeave={hover.onMouseLeave}
            >
              <NumberBadge no={element.no} isOn={isOn} />
              <span className="flex-1 font-medium">{element.label}</span>
              {discuss}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
