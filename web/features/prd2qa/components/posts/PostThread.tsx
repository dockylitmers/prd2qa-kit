"use client";

import { Loader2, Pencil } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";

import { BoardDropdown } from "@/features/prd2qa/components/BoardDropdown";
import {
  MentionText,
  PostReference,
} from "@/features/prd2qa/components/mentions/MentionText";
import { MentionTextarea } from "@/features/prd2qa/components/mentions/MentionTextarea";
import {
  useBoardUser,
  usePrd2qa,
} from "@/features/prd2qa/components/Prd2qaProvider";
import { AttachmentPicker } from "@/features/prd2qa/components/posts/AttachmentPicker";
import { CommentDeleteButton } from "@/features/prd2qa/components/posts/CommentDeleteButton";
import {
  DeviceTag,
  ElementChip,
  IssueChip,
  postStatusLabel,
  TcChip,
} from "@/features/prd2qa/components/posts/PostBadges";
import { PostEditForm } from "@/features/prd2qa/components/posts/PostEditForm";
import {
  useAddComment,
  useBoardErrorHandler,
  useMentionable,
  usePeople,
  usePost,
  useUpdatePost,
} from "@/features/prd2qa/hooks/usePrd2qaBoard";
import { formatStamp } from "@/features/prd2qa/lib/format";
import { parseIssueLink } from "@/features/prd2qa/lib/issue-link";
import { collectMentions } from "@/features/prd2qa/lib/mentions";
import {
  canAddIssue,
  canChangeDevice,
  canEditPost,
  POST_ACTION_TARGET,
  POST_STATUS_FLOW,
  type PostAction,
  postActionsFor,
  RESOLUTIONS,
} from "@/features/prd2qa/lib/permissions";
import {
  BUG_FIELDS,
  hasBugFields,
  POST_DEVICES,
} from "@/features/prd2qa/lib/post-fields";
import { readPostLinks } from "@/features/prd2qa/lib/post-links";
import { commentAnchor } from "@/features/prd2qa/lib/routes";
import type { Prd2qaText } from "@/features/prd2qa/lib/text";
import type {
  Attachment,
  PostDetail,
  PostDevice,
  PostEvent,
  PostResolution,
  PostStatus,
  PostType,
} from "@/features/prd2qa/types/api";
import type { PostLinkOptions } from "@/features/prd2qa/types/view";
import { cn } from "@/lib/utils";

// A status menu value: a status, or `closed:<reason>` to close with it.
const CLOSE_PREFIX = "closed:";
const NONE = "none";

const ACTION_STYLES: Record<PostAction, string> = {
  fixed: "border-[#2563C9] text-[#1B4E9E]",
  retestPass: "border-[#1B7F45] font-semibold text-[#155F35]",
  retestFail: "border-[#B4232A] text-[#9C1C22]",
};

function readText(value: unknown) {
  return typeof value === "string" ? value : "";
}

function readName(value: unknown) {
  return value && typeof value === "object" && "name" in value
    ? readText((value as { name: unknown }).name)
    : "";
}

function readFields(value: unknown) {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
}

function readIssueKey(value: unknown) {
  return value && typeof value === "object" && "key" in value
    ? readText((value as { key: unknown }).key)
    : "";
}

/** The post a `referenced` line names; null without a code. */
function readReference(data: PostEvent["data"]) {
  const code = readText(data?.code);
  if (!code) return null;
  return {
    code,
    title: readText(data?.title),
    commentId: readText(data?.commentId) || null,
  };
}

/** One line per change, from the API's event name and data. */
export function describeEvent(event: PostEvent, text: Prd2qaText) {
  const data = event.data ?? {};
  const status = (value: unknown) => {
    const key = readText(value);
    return key in text.post.statuses
      ? text.post.statuses[key as PostStatus]
      : key;
  };
  const type = (value: unknown) => {
    const key = readText(value);
    return key in text.post.types ? text.post.types[key as PostType] : key;
  };
  const device = (value: unknown) => {
    const key = readText(value);
    if (!key) return text.post.noneChosen;
    return key in text.post.deviceTags
      ? text.post.deviceTags[key as PostDevice]
      : key;
  };
  switch (event.event) {
    case "created":
      return text.post.events.created;
    case "status": {
      const line = text.post.events.status(status(data.from), status(data.to));
      const resolution = readText(data.resolution);
      return resolution in text.post.resolutions
        ? `${line} · ${text.post.resolutions[resolution as PostResolution]}`
        : line;
    }
    case "type":
      return text.post.events.type(type(data.from), type(data.to));
    case "device":
      return text.post.events.device(device(data.from), device(data.to));
    case "assignee":
      return text.post.events.assignee(readName(data.to) || "—");
    case "issue_added":
      return text.post.events.issue(readIssueKey(data.issue));
    case "issue_removed":
      return text.post.events.issueRemoved(readIssueKey(data.issue));
    case "edited": {
      const names: Record<string, string> = {
        title: text.post.title,
        body: text.post.body,
        mentions: text.post.mentionsField,
        ...text.post.bugFields,
      };
      const fields = readFields(data.fields).map(
        (field) => names[field] ?? field,
      );
      return text.post.events.edited(fields.join(", "));
    }
    case "referenced": {
      const source = readReference(event.data);
      if (!source) return text.post.events.other(event.event);
      const { before, after } = text.post.events.referenced;
      return `${before}${[source.code, source.title].filter(Boolean).join(" ")}${after}`;
    }
    default:
      return text.post.events.other(event.event);
  }
}

/**
 * An event's line; a `referenced` one names the post that mentioned this
 * one with its code as a link to it, as a `#PS-12` in a text links.
 */
function EventLine({ event }: { event: PostEvent }) {
  const { text } = usePrd2qa();
  const source =
    event.event === "referenced" ? readReference(event.data) : null;
  if (!source) return describeEvent(event, text);
  const { before, after } = text.post.events.referenced;
  return (
    <>
      {before}
      <PostReference
        code={source.code}
        label={source.code}
        title={source.title}
        commentId={source.commentId}
      />
      {after}
    </>
  );
}

function isVideo(attachment: Attachment) {
  return attachment.contentType.startsWith("video/");
}

type Props = {
  code: string;
  /** The post's screen's numbered elements, to name its `EL-<no>` link. */
  elements?: PostLinkOptions["elements"];
  /** Points the post's screen element out on the screenshot. */
  onPickElement?: (no: number) => void;
  /** Shown first in the row with the edit button, such as a link to the screen. */
  toolbarStart?: ReactNode;
};

export function PostThread({
  code,
  elements,
  onPickElement,
  toolbarStart,
}: Props) {
  const { text } = usePrd2qa();
  const post = usePost(code, true);

  if (post.isPending) {
    return (
      <div className="flex justify-center py-6">
        <Loader2 aria-hidden className="size-5 animate-spin text-[#4D4B46]" />
      </div>
    );
  }
  if (!post.data) {
    return (
      <p className="px-4 pb-4 text-[#9C1C22]">{text.post.requestFailed}</p>
    );
  }
  return (
    <PostThreadBody
      post={post.data}
      elements={elements}
      onPickElement={onPickElement}
      toolbarStart={toolbarStart}
    />
  );
}

function PostThreadBody({
  post,
  elements,
  onPickElement,
  toolbarStart,
}: { post: PostDetail } & Pick<
  Props,
  "elements" | "onPickElement" | "toolbarStart"
>) {
  const { text } = usePrd2qa();
  const user = useBoardUser();
  const update = useUpdatePost(post.code);
  const addComment = useAddComment(post.code);
  const people = useMentionable();
  const handleError = useBoardErrorHandler();
  const [isEditing, setIsEditing] = useState(false);
  const [isLinkFormOpen, setIsLinkFormOpen] = useState(false);
  const [issueInput, setIssueInput] = useState("");
  const [comment, setComment] = useState("");
  const [commentPicked, setCommentPicked] = useState<ReadonlySet<string>>(
    new Set(),
  );
  const [commentIssue, setCommentIssue] = useState("");
  const [isCommentIssueOpen, setIsCommentIssueOpen] = useState(false);
  const [commentFiles, setCommentFiles] = useState<Attachment[]>([]);

  const actions = postActionsFor(post);
  const isAdmin = user.role === "admin";
  const mayChangeDevice = canChangeDevice(post, user);
  const mayEdit = canEditPost(post, user);
  // What the post is about stays in sight above it, whoever opens it.
  const { element, ids } = readPostLinks(post.links, elements);
  // Who cannot change the device sees it as a tag, not a menu.
  const deviceTag = mayChangeDevice ? null : (post.device ?? null);
  // Kept when an admin turns a bug into another type, so still shown.
  const hasFields = hasBugFields(post);

  useScrollToComment(post);

  const handleAddIssue = () => {
    const issue = parseIssueLink(issueInput);
    if (!issue) return;
    update.mutate(
      { addIssue: issue.url },
      {
        onSuccess: () => {
          setIsLinkFormOpen(false);
          setIssueInput("");
        },
        onError: (error) => handleError(error),
      },
    );
  };

  /** A re-test pass closes without a reason: the API records it fixed. */
  const handleStatus = (status: PostStatus, resolution?: PostResolution) => {
    update.mutate(resolution ? { status, resolution } : { status }, {
      onError: (error) => handleError(error),
    });
  };

  const handleComment = () => {
    const value = comment.trim();
    if (!value) return;
    const issue = parseIssueLink(commentIssue)?.url;
    addComment.mutate(
      {
        text: value,
        issue,
        attachments: commentFiles.map((attachment) => attachment.url),
        // Not before the people to mention have loaded.
        ...(people.data
          ? { mentions: collectMentions([value], people.data, commentPicked) }
          : {}),
      },
      {
        onSuccess: () => {
          setComment("");
          setCommentPicked(new Set());
          setCommentIssue("");
          setIsCommentIssueOpen(false);
          setCommentFiles([]);
        },
        onError: (error) => handleError(error),
      },
    );
  };

  return (
    <div className="flex flex-col gap-3.5 px-4 pt-1 pb-[18px]">
      {toolbarStart || element || ids.length > 0 || deviceTag || mayEdit ? (
        <div className="flex flex-wrap items-center gap-2">
          {toolbarStart}
          {element ? (
            <ElementChip
              no={element.no}
              label={element.label}
              onPick={
                onPickElement ? () => onPickElement(element.no) : undefined
              }
              actionLabel={
                onPickElement
                  ? text.post.showOnShot(`${element.no} ${element.label}`)
                  : undefined
              }
            />
          ) : null}
          {ids.map((id) => (
            <TcChip key={id} id={id} />
          ))}
          <DeviceTag device={deviceTag} />
          {mayEdit && !isEditing ? (
            <button
              type="button"
              onClick={() => setIsEditing(true)}
              className="ml-auto inline-flex min-h-9 items-center gap-1.5 rounded-md px-2.5 text-[#4D4B46] hover:bg-[#F2F1EC] hover:text-[#1C1B19]"
            >
              <Pencil aria-hidden className="size-3.5" />
              {text.post.edit}
            </button>
          ) : null}
        </div>
      ) : null}

      {isEditing ? (
        <PostEditForm post={post} onDone={() => setIsEditing(false)} />
      ) : hasFields ? (
        <dl className="flex flex-col gap-2.5">
          {BUG_FIELDS.map((field) =>
            post[field]?.trim() ? (
              <div key={field} className="flex flex-col gap-0.5">
                <dt className="text-[13px] font-semibold text-[#4D4B46]">
                  {text.post.bugFields[field]}
                </dt>
                <dd>
                  <MentionText
                    text={post[field] ?? ""}
                    mentions={post.mentions}
                  />
                </dd>
              </div>
            ) : null,
          )}
          {post.body ? (
            <div className="flex flex-col gap-0.5">
              <dt className="text-[13px] font-semibold text-[#4D4B46]">
                {text.post.moreDetails}
              </dt>
              <dd>
                <MentionText text={post.body} mentions={post.mentions} />
              </dd>
            </div>
          ) : null}
        </dl>
      ) : post.body ? (
        <p>
          <MentionText text={post.body} mentions={post.mentions} />
        </p>
      ) : null}

      {post.attachments.length > 0 ? (
        <ul className="flex flex-wrap gap-2">
          {post.attachments.map((attachment) => (
            <li key={attachment.url}>
              {isVideo(attachment) ? (
                // biome-ignore lint/a11y/useMediaCaption: reviewers' screen recordings have no captions
                <video
                  src={attachment.url}
                  controls
                  preload="metadata"
                  className="h-[140px] rounded-lg border border-[#E3E1DA] bg-black"
                />
              ) : (
                <a href={attachment.url} target="_blank" rel="noreferrer">
                  {/* biome-ignore lint/performance/noImgElement: a reviewer's upload on the API's storage */}
                  <img
                    src={attachment.url}
                    alt={attachment.name ?? ""}
                    className="h-[140px] w-[84px] rounded-lg border border-[#E3E1DA] object-cover object-top"
                  />
                </a>
              )}
            </li>
          ))}
        </ul>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        <span className="w-16 flex-none font-semibold text-[#4D4B46]">
          {text.post.issues}
        </span>
        {post.issues.map((issue) => (
          <IssueChip key={issue.url} issue={issue} size="md" />
        ))}
        {canAddIssue(post, user) && !isLinkFormOpen ? (
          <button
            type="button"
            onClick={() => setIsLinkFormOpen(true)}
            className="min-h-8 rounded-md border border-dashed border-[#8A877F] bg-white px-2.5 text-[13px] hover:bg-[#FAF9F6]"
          >
            + {text.post.linkIssue}
          </button>
        ) : null}
        {isLinkFormOpen ? (
          <span className="inline-flex flex-wrap gap-1.5">
            <input
              type="url"
              inputMode="url"
              value={issueInput}
              aria-label={text.post.issuePlaceholder}
              placeholder={text.post.issuePlaceholder}
              onChange={(event) => setIssueInput(event.target.value)}
              className="min-h-9 min-w-[260px] rounded-md border border-[#C9C5BC] px-2.5 text-[13px]"
            />
            <button
              type="button"
              onClick={handleAddIssue}
              disabled={update.isPending}
              className="min-h-9 rounded-md bg-[#1C1B19] px-3 text-[13px] font-semibold text-white"
            >
              {text.post.link}
            </button>
          </span>
        ) : null}
      </div>

      {/* Anyone on the board sets the status. */}
      <div className="-ml-2 flex flex-wrap items-center gap-x-2 gap-y-1">
        {isAdmin ? <AdminPostFields post={post} /> : null}
        {mayChangeDevice ? <DeviceField post={post} /> : null}
        <StatusField
          post={post}
          isBusy={update.isPending}
          onPick={handleStatus}
        />
      </div>

      <ol className="flex flex-col gap-2.5 border-l-2 border-[#E3E1DA] pl-3.5">
        {post.timeline.map((entry) => (
          <li
            key={
              entry.kind === "comment"
                ? `comment-${entry.id}`
                : `event-${entry.at}-${entry.event}`
            }
            id={entry.kind === "comment" ? commentAnchor(entry.id) : undefined}
            // Comments sit further in than the changes, so who wrote what
            // stands out.
            className={cn("scroll-mt-24", entry.kind === "comment" && "ml-6")}
          >
            {entry.kind === "event" ? (
              <span className="text-[#4D4B46]">
                <strong className="font-semibold text-[#1C1B19]">
                  {formatStamp(entry.by.name, entry.at)}
                </strong>{" "}
                · <EventLine event={entry} />
              </span>
            ) : (
              <div className="flex flex-col gap-1 rounded-[10px] bg-[#F7F6F2] px-3.5 py-2.5">
                <span className="flex items-center justify-between gap-2 text-[13px] text-[#4D4B46]">
                  <strong className="font-semibold text-[#1C1B19]">
                    {formatStamp(entry.author.name, entry.at)}
                  </strong>
                  <CommentDeleteButton
                    postCode={post.code}
                    commentId={entry.id}
                    author={entry.author}
                  />
                </span>
                <MentionText text={entry.text} mentions={entry.mentions} />
                {entry.issue ? (
                  <IssueChip issue={entry.issue} size="md" />
                ) : null}
                {entry.attachments.length > 0 ? (
                  <span className="flex flex-wrap gap-1.5">
                    {entry.attachments.map((attachment) => (
                      <a
                        key={attachment.url}
                        href={attachment.url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[13px]"
                      >
                        {attachment.name ?? text.post.attach}
                      </a>
                    ))}
                  </span>
                ) : null}
              </div>
            )}
          </li>
        ))}
      </ol>

      <div className="flex flex-col gap-2">
        {post.status === "closed" && post.resolution === "merged" ? (
          <p className="text-[13px] text-[#4D4B46]">{text.post.mergedHint}</p>
        ) : null}
        <MentionTextarea
          rows={2}
          value={comment}
          aria-label={text.post.comment}
          placeholder={text.post.comment}
          onChange={setComment}
          onMention={(personId) =>
            setCommentPicked((current) => new Set(current).add(personId))
          }
          postCode={post.code}
          className="w-full resize-y rounded-lg border border-[#C9C5BC] px-3 py-2.5"
        />
        {isCommentIssueOpen ? (
          <input
            type="url"
            inputMode="url"
            value={commentIssue}
            aria-label={text.post.issueLink}
            placeholder={text.post.issuePlaceholder}
            onChange={(event) => setCommentIssue(event.target.value)}
            className="min-h-[38px] rounded-lg border border-[#C9C5BC] px-2.5 text-[13px]"
          />
        ) : null}
        <div className="flex flex-wrap items-center gap-2">
          <AttachmentPicker
            attachments={commentFiles}
            onChange={setCommentFiles}
          />
          <button
            type="button"
            aria-pressed={isCommentIssueOpen}
            onClick={() => setIsCommentIssueOpen((open) => !open)}
            className={cn(
              "min-h-10 rounded-lg border border-[#C9C5BC] px-3 py-1.5",
              isCommentIssueOpen
                ? "bg-[#EFEDE7]"
                : "bg-white hover:bg-[#FAF9F6]",
            )}
          >
            {text.post.issueLink}
          </button>
          {actions.map((action) => (
            <button
              key={action}
              type="button"
              disabled={update.isPending}
              onClick={() => handleStatus(POST_ACTION_TARGET[action])}
              className={cn(
                "min-h-10 rounded-lg border bg-white px-3 py-1.5",
                ACTION_STYLES[action],
              )}
            >
              {text.post[action]}
            </button>
          ))}
          <button
            type="button"
            onClick={handleComment}
            disabled={addComment.isPending}
            className="ml-auto min-h-10 rounded-lg bg-[#1C1B19] px-4 py-1.5 font-semibold text-white disabled:opacity-60"
          >
            {text.post.commentButton}
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * A link to a comment (`#comment-3`) scrolls to it once the thread has
 * loaded: the browser looked for it before it was there.
 */
function useScrollToComment(post: PostDetail) {
  const hasComments = post.commentCount > 0;
  useEffect(() => {
    if (!hasComments) return;
    const id = window.location.hash.slice(1);
    if (!id.startsWith(commentAnchor(""))) return;
    document.getElementById(id)?.scrollIntoView?.({ block: "center" });
  }, [hasComments]);
}

/**
 * The status and, to close, the reason: one menu, like GitHub's "Close
 * as". An old reason no longer offered stays checked but cannot be picked.
 */
function StatusField({
  post,
  isBusy,
  onPick,
}: {
  post: PostDetail;
  isBusy: boolean;
  onPick: (status: PostStatus, resolution?: PostResolution) => void;
}) {
  const { text } = usePrd2qa();
  const reasons = RESOLUTIONS[post.type];
  const current =
    post.status === "closed"
      ? `${CLOSE_PREFIX}${post.resolution ?? ""}`
      : post.status;
  const keptReason =
    post.status === "closed" &&
    (!post.resolution || !reasons.includes(post.resolution));

  const options = [
    ...POST_STATUS_FLOW[post.type]
      .filter((status) => status !== "closed")
      .map((status) => ({ value: status, label: text.post.statuses[status] })),
    ...(keptReason
      ? [
          {
            value: current,
            label: post.resolution
              ? text.post.resolutions[post.resolution]
              : text.post.statuses.closed,
            group: text.post.closeAs,
            disabled: true,
          },
        ]
      : []),
    ...reasons.map((reason) => ({
      value: `${CLOSE_PREFIX}${reason}`,
      label: text.post.resolutions[reason],
      group: text.post.closeAs,
    })),
  ];

  return (
    <BoardDropdown
      label={text.post.changeStatus}
      value={current}
      valueText={postStatusLabel(post, text)}
      disabled={isBusy}
      isSearchable={false}
      options={options}
      onChange={(next) => {
        if (next.startsWith(CLOSE_PREFIX)) {
          onPick("closed", next.slice(CLOSE_PREFIX.length) as PostResolution);
        } else {
          onPick(next as PostStatus);
        }
      }}
    />
  );
}

const POST_TYPES: PostType[] = ["bug", "opinion", "question"];

/** Which phone the post is about, next to the type; it can be taken off. */
function DeviceField({ post }: { post: PostDetail }) {
  const { text } = usePrd2qa();
  const update = useUpdatePost(post.code);
  const handleError = useBoardErrorHandler();

  return (
    <BoardDropdown
      label={text.post.device}
      value={post.device ?? NONE}
      emptyValue={NONE}
      disabled={update.isPending}
      onChange={(next) =>
        update.mutate(
          { device: next === NONE ? null : (next as PostDevice) },
          { onError: (error) => handleError(error) },
        )
      }
      options={[
        { value: NONE, label: text.post.noneChosen },
        ...POST_DEVICES.map((device) => ({
          value: device,
          label: text.post.devices[device],
        })),
      ]}
    />
  );
}

/** Type and assignee, which only an admin sets. */
function AdminPostFields({ post }: { post: PostDetail }) {
  const { text } = usePrd2qa();
  const people = usePeople();
  const update = useUpdatePost(post.code);
  const handleError = useBoardErrorHandler();
  const active = (people.data ?? []).filter((person) => person.active);
  const assignees = [
    ...(post.assignee && !active.some((p) => p.id === post.assignee?.id)
      ? [post.assignee]
      : []),
    ...active,
  ];

  // A closed post's reason belongs to its type; reopen it to change type.
  const isTypeLocked = post.status === "closed";

  return (
    <>
      <span className="inline-flex items-center gap-1">
        <BoardDropdown
          label={text.post.type}
          value={post.type}
          disabled={update.isPending || isTypeLocked}
          onChange={(type) =>
            update.mutate({ type }, { onError: (error) => handleError(error) })
          }
          options={POST_TYPES.map((type) => ({
            value: type,
            label: text.post.types[type],
          }))}
        />
        {isTypeLocked ? (
          <span className="text-[12.5px] text-[#6B6862]">
            {text.post.typeLocked}
          </span>
        ) : null}
      </span>
      <BoardDropdown
        label={text.post.assignee}
        value={post.assignee?.id ?? NONE}
        emptyValue={NONE}
        disabled={update.isPending}
        onChange={(next) =>
          update.mutate(
            { assignee: next === NONE ? null : next },
            { onError: (error) => handleError(error) },
          )
        }
        options={[
          { value: NONE, label: text.post.noAssignee },
          ...assignees.map((person) => ({
            value: person.id,
            label: person.name,
          })),
        ]}
      />
    </>
  );
}
