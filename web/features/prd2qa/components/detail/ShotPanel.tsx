import Image from "next/image";
import type { ReactNode } from "react";

import type { ElementModel, ShotModel } from "@/features/prd2qa/types/view";
import { cn } from "@/lib/utils";

/** Room a number keeps from the screenshot's right and top edges. */
const EDGE_RIGHT = "18px";
const EDGE_TOP = "14px";

/** A screenshot wider than it is tall is a desktop page. */
export function isDesktopViewport([width, height]: [number, number]) {
  return width > height;
}

/**
 * Where an element's number sits, as CSS over the screenshot: at the top right
 * corner of its box, or just above and right of its point, so it never covers
 * the element. It stays inside the screenshot at any display width.
 */
export function markerPosition(element: Pick<ElementModel, "box" | "pt">) {
  if (element.box) {
    const [left, top, width] = element.box;
    const right = Math.round((left + width) * 100) / 100;
    return {
      left: `min(${right}%, 100% - ${EDGE_RIGHT})`,
      top: `max(${top}%, ${EDGE_TOP})`,
    };
  }
  if (element.pt) {
    return {
      left: `calc(${element.pt[0]}% + 13px)`,
      top: `max(${element.pt[1]}% - 21px, ${EDGE_TOP})`,
    };
  }
  return null;
}

type ShotLayersProps = {
  shot: ShotModel;
  alt: string;
  sizes: string;
  elements: ElementModel[];
  highlighted: number | null;
};

/** The screenshot with its element boxes and numbers laid over it. */
function ShotLayers({
  shot,
  alt,
  sizes,
  elements,
  highlighted,
}: ShotLayersProps) {
  return (
    <div className="relative overflow-hidden bg-white">
      <Image
        src={shot.file}
        alt={alt}
        width={shot.viewport[0]}
        height={shot.viewport[1]}
        sizes={sizes}
        className="block h-auto w-full"
        // Straight from /prd2qa/shots with the session cookie: the
        // image optimizer would fetch it without one and cache it
        // for anyone.
        unoptimized
        priority
      />
      {elements.map((element) =>
        element.box ? (
          <span
            key={`box-${element.no}`}
            aria-hidden
            className={cn(
              "absolute box-border rounded-md border-[#2347B8]",
              highlighted === element.no
                ? "border-[3px] bg-[#2347B8]/12"
                : "border-[1.5px] border-dashed",
            )}
            style={{
              left: `${element.box[0]}%`,
              top: `${element.box[1]}%`,
              width: `${element.box[2]}%`,
              height: `${element.box[3]}%`,
            }}
          />
        ) : null,
      )}
      {elements.map((element) => {
        const position = markerPosition(element);
        if (!position) return null;
        const isOn = highlighted === element.no;
        return (
          <span
            key={`no-${element.no}`}
            aria-hidden
            className={cn(
              "absolute flex -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full text-xs font-bold text-white shadow-[0_0_0_2px_#FFFFFF]",
              isOn ? "size-7 bg-[#2347B8]" : "size-[22px] bg-[#1C1B19]",
            )}
            style={position}
          >
            {element.no}
          </span>
        );
      })}
    </div>
  );
}

type BrowserWindowProps = {
  path?: string;
  capturedAt?: string;
  isEmpty?: boolean;
  children: ReactNode;
};

/** A desktop page as a browser window: a bar with the screen's path on top. */
function BrowserWindow({
  path,
  capturedAt,
  isEmpty = false,
  children,
}: BrowserWindowProps) {
  return (
    <figure
      className={cn(
        "min-w-0 overflow-hidden rounded-xl",
        isEmpty
          ? "border-2 border-dashed border-[#C9C5BC] bg-white/60"
          : "border border-[#D6D3CB] bg-white shadow-[0_6px_20px_rgba(28,27,25,0.10)]",
      )}
    >
      <figcaption className="flex h-9 items-center gap-3 border-b border-[#E3E1DA] bg-[#FAF9F6] px-3">
        <span aria-hidden className="flex flex-none gap-1.5">
          <span className="size-2.5 rounded-full bg-[#C9C5BC]" />
          <span className="size-2.5 rounded-full bg-[#C9C5BC]" />
          <span className="size-2.5 rounded-full bg-[#C9C5BC]" />
        </span>
        <span className="min-w-0 flex-1 truncate rounded-md border border-[#E3E1DA] bg-white px-2.5 py-0.5 text-xs text-[#4D4B46]">
          {path}
        </span>
        {capturedAt ? (
          <span className="flex-none text-xs text-[#4D4B46] tabular-nums">
            {capturedAt}
          </span>
        ) : null}
      </figcaption>
      {children}
    </figure>
  );
}

type Props = {
  shot?: ShotModel;
  missingReason: string | null;
  /** The screen's path, shown in a desktop page's address bar. */
  path?: string;
  /** The page size to draw the placeholder at when there is no shot. */
  placeholderViewport?: [number, number] | null;
  elements: ElementModel[];
  highlighted: number | null;
  alt: string;
  /** Every shot, when some are not reachable from a tab in the contents. */
  switcher?: { label: string; shots: ShotModel[] };
  onPickShot?: (state: string) => void;
};

/**
 * The screenshot large, with a numbered marker per content item: a phone
 * frame for app screens, a browser window for desktop pages.
 */
export function ShotPanel({
  shot,
  missingReason,
  path,
  placeholderViewport,
  elements,
  highlighted,
  alt,
  switcher,
  onPickShot,
}: Props) {
  const viewport = shot?.viewport ?? placeholderViewport;
  const isDesktop = viewport ? isDesktopViewport(viewport) : false;

  const shotSwitcher = switcher ? (
    <fieldset className="flex min-w-0 flex-wrap justify-center gap-1.5">
      <legend className="sr-only">{switcher.label}</legend>
      {switcher.shots.map((option) => {
        const isActive = option.state === shot?.state;
        return (
          <button
            key={option.state}
            type="button"
            aria-pressed={isActive}
            onClick={() => onPickShot?.(option.state)}
            className={cn(
              "min-h-[34px] rounded-full border-[1.5px] border-[#1C1B19] px-[11px] py-[3px] text-[13px]",
              isActive
                ? "bg-[#1C1B19] text-white"
                : "bg-white hover:bg-[#FAF9F6]",
            )}
          >
            {option.name}
          </button>
        );
      })}
    </fieldset>
  ) : null;

  if (isDesktop && viewport) {
    return (
      <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-3 rounded-2xl bg-[#EBE9E2] p-4 sm:p-5">
        {shot ? (
          <BrowserWindow path={path} capturedAt={shot.capturedAt}>
            <ShotLayers
              shot={shot}
              alt={alt}
              sizes="(max-width: 960px) 100vw, 1000px"
              elements={elements}
              highlighted={highlighted}
            />
          </BrowserWindow>
        ) : (
          <BrowserWindow path={path} isEmpty>
            <div
              className="flex items-center justify-center p-8 text-center text-[#4D4B46]"
              style={{ aspectRatio: `${viewport[0]} / ${viewport[1]}` }}
            >
              {missingReason}
            </div>
          </BrowserWindow>
        )}
        {shotSwitcher}
      </div>
    );
  }

  return (
    <div className="flex min-w-0 flex-[999_1_560px] justify-center rounded-2xl bg-[#EBE9E2] px-4 py-8 sm:px-5">
      <figure className="flex w-[430px] max-w-full flex-col gap-2.5">
        {shot ? (
          <div className="rounded-[34px] bg-[#1C1B19] p-[11px]">
            <div className="overflow-hidden rounded-3xl">
              <ShotLayers
                shot={shot}
                alt={alt}
                sizes="(max-width: 480px) 100vw, 408px"
                elements={elements}
                highlighted={highlighted}
              />
            </div>
          </div>
        ) : (
          <div className="flex aspect-[390/844] items-center justify-center rounded-[34px] border-2 border-dashed border-[#C9C5BC] bg-white/60 p-8 text-center text-[#4D4B46]">
            {missingReason}
          </div>
        )}
        {shotSwitcher}
        {shot ? (
          <figcaption className="text-center text-[13px] text-[#4D4B46]">
            {shot.capturedAt}
          </figcaption>
        ) : null}
      </figure>
    </div>
  );
}
