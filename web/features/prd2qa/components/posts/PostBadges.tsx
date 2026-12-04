"use client";

import { usePrd2qa } from "@/features/prd2qa/components/Prd2qaProvider";
import { isOpenPost } from "@/features/prd2qa/lib/permissions";
import type {
  IssueLink,
  PostDevice,
  PostSummary,
  PostType,
} from "@/features/prd2qa/types/api";
import { cn } from "@/lib/utils";

const TYPE_STYLES: Record<PostType, string> = {
  bug: "bg-[#FBE9E9] text-[#9C1C22]",
  opinion: "bg-[#EFEAFB] text-[#4B2D9E]",
  question: "bg-[#EFEDE7] text-[#3A3935]",
};

const TOOL_MARKS: Record<
  IssueLink["tool"],
  { mark: string; color: string; name: string }
> = {
  github: { mark: "G", color: "bg-[#24292F]", name: "GitHub" },
  jira: { mark: "J", color: "bg-[#0B57D0]", name: "Jira" },
  linear: { mark: "L", color: "bg-[#5E6AD2]", name: "Linear" },
  link: { mark: "↗", color: "bg-[#6B6862]", name: "" },
};

export function PostTypeBadge({ type }: { type: PostType }) {
  const { text } = usePrd2qa();
  return (
    <span
      className={cn(
        "w-fit flex-none rounded px-2 py-px text-[12.5px] font-semibold",
        TYPE_STYLES[type],
      )}
    >
      {text.post.types[type]}
    </span>
  );
}

/** Beside the title of a post whose title or text was changed. */
export function EditedTag({ editedAt }: { editedAt?: string | null }) {
  const { text } = usePrd2qa();
  if (!editedAt) return null;
  return (
    <span className="flex-none text-xs font-normal text-[#6B6862]">
      {text.post.edited}
    </span>
  );
}

/** The phone a post is about; nothing when none was picked. */
export function DeviceTag({ device }: { device?: PostDevice | null }) {
  const { text } = usePrd2qa();
  if (!device) return null;
  return (
    <span className="w-fit flex-none rounded border border-[#8A877F] bg-white px-1.5 text-xs font-medium text-[#3A3935]">
      {text.post.deviceTags[device]}
    </span>
  );
}

export function postStatusLabel(
  post: Pick<PostSummary, "status" | "resolution">,
  text: ReturnType<typeof usePrd2qa>["text"],
) {
  const status = text.post.statuses[post.status];
  return post.status === "closed" && post.resolution
    ? `${status} · ${text.post.resolutions[post.resolution]}`
    : status;
}

/**
 * A post's status as a pill: a new post is quiet grey, a post on hold is
 * solid grey, work under way is amber, a bug waiting for the client's retest is solid blue so the client
 * spots it, and a closed post is green.
 */
function statusPillStyle(post: Pick<PostSummary, "status">) {
  if (post.status === "new") {
    return "bg-white text-[#6B6862] ring-1 ring-inset ring-[#D6D3CB]";
  }
  if (post.status === "pending") return "bg-[#E7E5DF] text-[#57534B]";
  if (post.status === "retest") return "bg-[#2347B8] text-white";
  return isOpenPost(post)
    ? "bg-[#FBEBD3] text-[#7A4100]"
    : "bg-[#E3F2E8] text-[#155F35]";
}

export function PostStatusPill({
  post,
}: {
  post: Pick<PostSummary, "status" | "resolution">;
}) {
  const { text } = usePrd2qa();
  return (
    <span
      className={cn(
        "w-fit rounded-full px-2.5 py-0.5 text-[12.5px] font-semibold",
        statusPillStyle(post),
      )}
    >
      {postStatusLabel(post, text)}
    </span>
  );
}

/**
 * The screen element a post is about, numbered as on the screenshot. With
 * `onPick` it is a button that points the element out there.
 */
export function ElementChip({
  no,
  label,
  onPick,
  actionLabel,
}: {
  no: number;
  label: string;
  onPick?: () => void;
  /** What the button does, for screen readers. */
  actionLabel?: string;
}) {
  const content = (
    <>
      <span className="flex size-4 flex-none items-center justify-center rounded-full bg-[#1C1B19] text-[10px] font-bold text-white">
        {no}
      </span>
      <span>{label}</span>
    </>
  );
  const frame =
    "inline-flex items-center gap-1 rounded bg-[#EEF2FC] px-1.5 text-xs text-[#1C1B19]";
  if (!onPick) return <span className={frame}>{content}</span>;
  return (
    <button
      type="button"
      aria-label={actionLabel}
      onClick={onPick}
      className={cn(
        frame,
        "min-h-8 border border-[#2347B8] hover:bg-[#DCE5FA]",
      )}
    >
      {content}
    </button>
  );
}

/** A TC (or an older post's requirement) the post is about, by its ID. */
export function TcChip({ id }: { id: string }) {
  return (
    <span className="inline-flex w-fit items-center rounded bg-[#F2F0EA] px-1.5 font-mono text-xs text-[#3A3935]">
      {id}
    </span>
  );
}

type IssueChipProps = {
  issue: IssueLink;
  size?: "sm" | "md";
  /** Off inside a row that is itself a button; the expanded post links it. */
  isLink?: boolean;
};

/** Opens the issue in its own tool; the board keeps only the link. */
export function IssueChip({
  issue,
  size = "sm",
  isLink = true,
}: IssueChipProps) {
  const tool = TOOL_MARKS[issue.tool];
  const label = tool.name ? `${tool.name} ${issue.key}` : issue.key;
  const className = cn(
    "inline-flex w-fit items-center gap-1 rounded border border-[#C9C5BC] bg-white text-[#1C1B19] no-underline",
    size === "sm"
      ? "px-1.5 text-xs"
      : "min-h-8 gap-1.5 rounded-md px-2.5 text-[13px]",
    isLink && "hover:bg-[#FAF9F6]",
  );
  const content = (
    <>
      <span
        aria-hidden
        className={cn(
          "inline-flex items-center justify-center rounded-[3px] font-bold text-white",
          size === "sm" ? "size-3.5 text-[9px]" : "size-4 text-[10px]",
          tool.color,
        )}
      >
        {tool.mark}
      </span>
      {label}
    </>
  );
  if (!isLink) return <span className={className}>{content}</span>;
  return (
    <a href={issue.url} target="_blank" rel="noreferrer" className={className}>
      {content}
    </a>
  );
}
