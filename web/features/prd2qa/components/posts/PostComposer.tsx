"use client";

import { type FormEvent, useId, useState } from "react";

import { BoardDropdown } from "@/features/prd2qa/components/BoardDropdown";
import { usePrd2qa } from "@/features/prd2qa/components/Prd2qaProvider";
import { AttachmentPicker } from "@/features/prd2qa/components/posts/AttachmentPicker";
import { PostTextFields } from "@/features/prd2qa/components/posts/PostTextFields";
import {
  useBoardErrorHandler,
  useCreatePost,
  useMentionable,
} from "@/features/prd2qa/hooks/usePrd2qaBoard";
import { parseIssueLink } from "@/features/prd2qa/lib/issue-link";
import { collectMentions } from "@/features/prd2qa/lib/mentions";
import {
  BUG_FIELDS,
  type BugFieldValues,
  hasBugFields,
  POST_DEVICES,
  postText,
} from "@/features/prd2qa/lib/post-fields";
import {
  elementLink,
  elementNoOf,
  MAX_POST_LINKS,
} from "@/features/prd2qa/lib/post-links";
import type {
  Attachment,
  PostDevice,
  PostType,
} from "@/features/prd2qa/types/api";
import type { PostLinkOptions, ScreenRef } from "@/features/prd2qa/types/view";

const TYPES: PostType[] = ["bug", "opinion", "question"];
const NO_OPTIONS: PostLinkOptions = { elements: [], tcs: [] };
// A dropdown value for "not picked".
const NONE = "none";

export type PostDraft = Partial<BugFieldValues> & {
  type: PostType;
  title?: string;
  body?: string;
  /** Picked at the start: TC IDs and a screen item as `EL-<no>`. */
  links: string[];
  /**
   * From a TC marked failed. On a form already open it makes the post a bug
   * about that TC alone and brings the TC's steps and expected result.
   */
  isFailedTc?: boolean;
};

/** What a draft writes in the bug fields; empty where it has nothing. */
function draftFields(draft?: PostDraft): BugFieldValues {
  return {
    steps: draft?.steps ?? "",
    expected: draft?.expected ?? "",
    actual: draft?.actual ?? "",
  };
}

export type PostComposerProps = {
  /** The screen's items and TCs the post can point at. */
  linkOptions?: PostLinkOptions;
  /** The screen the post is about; on the discussions page it is picked. */
  screenId?: string;
  screens?: ScreenRef[];
  /** Each screen's items and TCs, when the screen is picked here. */
  linkOptionsByScreen?: Record<string, PostLinkOptions>;
  /**
   * What the form starts with. A new draft while the form is open only
   * repoints the post: a pencil's screen element replaces the picked one
   * and its TC joins the picked ones; a failed TC's draft is described at
   * `isFailedTc`. What was written by hand stays.
   */
  draft?: PostDraft;
  onCancel: () => void;
  onCreated: (code: string) => void;
};

export function PostComposer({
  linkOptions = NO_OPTIONS,
  screenId,
  screens,
  linkOptionsByScreen,
  draft,
  onCancel,
  onCreated,
}: PostComposerProps) {
  const { text } = usePrd2qa();
  const formId = useId();
  const createPost = useCreatePost();
  const people = useMentionable();
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  const handleError = useBoardErrorHandler();
  const [type, setType] = useState<PostType>(draft?.type ?? "bug");
  const [title, setTitle] = useState(draft?.title ?? "");
  const [body, setBody] = useState(draft?.body ?? "");
  // Kept while the type changes; a non-bug takes them into its text.
  const [fields, setFields] = useState<BugFieldValues>(() =>
    draftFields(draft),
  );
  // What drafts last wrote in each field: a field still holding it was not
  // changed by hand, so a failed TC's draft may write it again.
  const [draftWrote, setDraftWrote] = useState<BugFieldValues>(() =>
    draftFields(draft),
  );
  const [device, setDevice] = useState<PostDevice | null>(null);
  const [element, setElement] = useState<number | null>(
    () =>
      (draft?.links ?? []).map(elementNoOf).find((no) => no !== null) ?? null,
  );
  const [tcIds, setTcIds] = useState<string[]>(
    () => draft?.links.filter((link) => elementNoOf(link) === null) ?? [],
  );
  const [issueUrl, setIssueUrl] = useState("");
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [pickedScreen, setPickedScreen] = useState(screenId ?? "");
  const [isTitleMissing, setIsTitleMissing] = useState(false);
  const [shownDraft, setShownDraft] = useState(draft);

  const options = linkOptionsByScreen
    ? (linkOptionsByScreen[pickedScreen] ?? NO_OPTIONS)
    : linkOptions;
  const pickedElement = options.elements.some((e) => e.no === element)
    ? element
    : null;
  // What the bug fields hold goes into the text of a non-bug.
  const isMerging = type !== "bug" && hasBugFields(fields);
  const pickedTcs = tcIds.filter((id) =>
    options.tcs.some((tc) => tc.id === id),
  );
  // The API takes so many links; the screen element counts as one.
  const linkCount = pickedTcs.length + (pickedElement === null ? 0 : 1);
  const isLinksFull = linkCount >= MAX_POST_LINKS;

  // A later draft repoints the post; what was written by hand stays.
  if (draft !== shownDraft) {
    setShownDraft(draft);
    const no = draft?.links.map(elementNoOf).find((n) => n !== null) ?? null;
    const ids = draft?.links.filter((link) => elementNoOf(link) === null) ?? [];
    if (draft?.isFailedTc) {
      setType("bug");
      setTcIds(ids);
      const incoming = draftFields(draft);
      const nextFields = { ...fields };
      const nextWrote = { ...draftWrote };
      for (const field of BUG_FIELDS) {
        const value = fields[field];
        if (value.trim() && value !== draftWrote[field]) continue;
        nextFields[field] = incoming[field];
        nextWrote[field] = incoming[field];
      }
      setFields(nextFields);
      setDraftWrote(nextWrote);
    } else {
      // One element replaces another; a new one needs room.
      if (no !== null && (pickedElement !== null || !isLinksFull)) {
        setElement(no);
      }
      const added = ids
        .filter((id) => !tcIds.includes(id))
        .slice(0, Math.max(0, MAX_POST_LINKS - linkCount));
      if (added.length > 0) setTcIds([...tcIds, ...added]);
    }
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!title.trim()) {
      setIsTitleMissing(true);
      return;
    }
    const issue = parseIssueLink(issueUrl);
    const content = postText(type, body, fields, text.post.bugFields);
    // Not before the people to mention have loaded: they could not be told.
    const mentions = people.data
      ? collectMentions(
          [
            content.steps,
            content.expected,
            content.actual,
            content.body,
          ].filter((value): value is string => Boolean(value)),
          people.data,
          picked,
        )
      : undefined;
    createPost.mutate(
      {
        type,
        title: title.trim(),
        ...content,
        ...(mentions ? { mentions } : {}),
        ...(device ? { device } : {}),
        screenId: pickedScreen || undefined,
        links: [
          ...(pickedElement === null ? [] : [elementLink(pickedElement)]),
          ...pickedTcs,
        ],
        issues: issue ? [issue.url] : [],
        attachments: attachments.map((attachment) => attachment.url),
      },
      {
        onSuccess: (post) => onCreated(post.code),
        onError: (error) => handleError(error),
      },
    );
  };

  const addPicked = (personId: string) =>
    setPicked((current) => new Set(current).add(personId));

  return (
    <form
      onSubmit={handleSubmit}
      aria-label={text.post.newPost}
      className="flex flex-col gap-3 rounded-xl border-[1.5px] border-[#1C1B19] bg-white p-4"
    >
      <PostTextFields
        formId={formId}
        hasBugFields={type === "bug"}
        title={title}
        onTitleChange={(next) => {
          setTitle(next);
          setIsTitleMissing(false);
        }}
        isTitleMissing={isTitleMissing}
        fields={fields}
        onFieldsChange={setFields}
        body={body}
        onBodyChange={setBody}
        bodyNote={isMerging ? text.post.bugFieldsMerged : undefined}
        onMention={addPicked}
        picks={
          <div className="-ml-2 flex flex-wrap items-center gap-x-2 gap-y-1">
            <BoardDropdown
              label={text.post.type}
              value={type}
              onChange={setType}
              options={TYPES.map((candidate) => ({
                value: candidate,
                label: text.post.types[candidate],
              }))}
            />
            <BoardDropdown
              label={text.post.device}
              value={device ?? NONE}
              emptyValue={NONE}
              onChange={(next) => setDevice(next === NONE ? null : next)}
              options={[
                { value: NONE, label: text.post.noneChosen },
                ...POST_DEVICES.map((candidate) => ({
                  value: candidate,
                  label: text.post.devices[candidate],
                })),
              ]}
            />
            {screens ? (
              <BoardDropdown
                label={text.post.screen}
                value={pickedScreen || NONE}
                emptyValue={NONE}
                onChange={(next) => {
                  setPickedScreen(next === NONE ? "" : next);
                  setElement(null);
                  setTcIds([]);
                }}
                options={[
                  { value: NONE, label: text.post.noScreen },
                  ...screens.map((option) => ({
                    value: option.id,
                    label: option.name,
                  })),
                ]}
              />
            ) : null}
            {options.elements.length > 0 ? (
              <BoardDropdown
                label={text.post.element}
                value={pickedElement === null ? NONE : String(pickedElement)}
                emptyValue={NONE}
                onChange={(next) =>
                  setElement(next === NONE ? null : Number(next))
                }
                options={[
                  { value: NONE, label: text.post.noneChosen },
                  ...options.elements.map((option) => ({
                    value: String(option.no),
                    label: `${option.no}. ${option.label}`,
                    // Changing the element keeps the count; adding one does not.
                    disabled: pickedElement === null && isLinksFull,
                  })),
                ]}
              />
            ) : null}
            {options.tcs.length > 0 ? (
              <BoardDropdown
                isMultiple
                label={text.post.tcs}
                value={pickedTcs}
                onChange={setTcIds}
                options={options.tcs.map((tc) => ({
                  value: tc.id,
                  label: tc.id,
                  keywords: `${tc.ref} ${tc.summary ?? ""}`,
                  disabled: !pickedTcs.includes(tc.id) && isLinksFull,
                  content: (
                    <span className="flex min-w-0 flex-col gap-0.5">
                      <span className="flex flex-wrap gap-x-2">
                        <code className="font-mono text-[12.5px] font-medium">
                          {tc.id}
                        </code>{" "}
                        <code className="font-mono text-[12px] text-[#6B6862]">
                          {tc.ref}
                        </code>
                      </span>{" "}
                      {tc.summary ? (
                        <span className="text-[13px] text-[#4D4B46]">
                          {tc.summary}
                        </span>
                      ) : null}
                    </span>
                  ),
                }))}
              />
            ) : null}
            {isLinksFull ? (
              <p className="basis-full pl-2 text-[13px] text-[#6B6862]">
                {text.post.linksFull(MAX_POST_LINKS)}
              </p>
            ) : null}
          </div>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <AttachmentPicker attachments={attachments} onChange={setAttachments} />
        <input
          type="url"
          inputMode="url"
          value={issueUrl}
          aria-label={text.post.issues}
          placeholder={text.post.issuePlaceholder}
          onChange={(event) => setIssueUrl(event.target.value)}
          className="min-h-10 min-w-0 flex-[1_1_180px] rounded-lg border border-[#C9C5BC] px-3 py-1.5 text-[13px] placeholder:text-[#8A877F]"
        />
        <button
          type="button"
          onClick={onCancel}
          className="ml-auto min-h-10 rounded-lg border border-[#C9C5BC] bg-white px-3.5 py-1.5 hover:bg-[#FAF9F6]"
        >
          {text.post.cancel}
        </button>
        <button
          type="submit"
          disabled={createPost.isPending}
          className="min-h-10 rounded-lg bg-[#1C1B19] px-4 py-1.5 font-semibold text-white disabled:opacity-60"
        >
          {text.post.submit}
        </button>
      </div>
    </form>
  );
}
