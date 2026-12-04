"use client";

import { type FormEvent, useId, useState } from "react";

import {
  useBoardUser,
  usePrd2qa,
} from "@/features/prd2qa/components/Prd2qaProvider";
import { PostTextFields } from "@/features/prd2qa/components/posts/PostTextFields";
import {
  useBoardErrorHandler,
  useMentionable,
  usePeople,
  useUpdatePost,
} from "@/features/prd2qa/hooks/usePrd2qaBoard";
import {
  ALL_MENTION,
  collectMentions,
  keptMentions,
} from "@/features/prd2qa/lib/mentions";
import {
  BUG_FIELDS,
  type BugFieldValues,
} from "@/features/prd2qa/lib/post-fields";
import type {
  PostContentFields,
  PostDetail,
} from "@/features/prd2qa/types/api";

export type PostEditFormProps = {
  post: PostDetail;
  onDone: () => void;
};

function sameMentions(a: string[], b: string[]) {
  return a.length === b.length && a.every((target) => b.includes(target));
}

/**
 * Changes a post's title and text in the new-post form's fields; a bug's
 * steps, expected and actual result too. Sends only what changed, with the
 * mentions the text now holds. Until the people to mention have loaded it
 * leaves the mentions as they are.
 */
export function PostEditForm({ post, onDone }: PostEditFormProps) {
  const { text } = usePrd2qa();
  const formId = useId();
  const update = useUpdatePost(post.code);
  const user = useBoardUser();
  const people = useMentionable();
  // Names of people no longer active, which only admins can read.
  const everyone = usePeople(undefined, user.role === "admin");
  const handleError = useBoardErrorHandler();
  const isBug = post.type === "bug";
  const [title, setTitle] = useState(post.title);
  const [body, setBody] = useState(post.body);
  const [fields, setFields] = useState<BugFieldValues>({
    steps: post.steps ?? "",
    expected: post.expected ?? "",
    actual: post.actual ?? "",
  });
  const [picked, setPicked] = useState<ReadonlySet<string>>(
    () =>
      new Set((post.mentions ?? []).filter((target) => target !== ALL_MENTION)),
  );
  const [isTitleMissing, setIsTitleMissing] = useState(false);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!title.trim()) {
      setIsTitleMissing(true);
      return;
    }
    const changes: PostContentFields = {};
    if (title.trim() !== post.title) changes.title = title.trim();
    if (body.trim() !== post.body.trim()) changes.body = body.trim();
    if (isBug) {
      for (const field of BUG_FIELDS) {
        const value = fields[field].trim();
        if (value !== (post[field] ?? "").trim()) changes[field] = value;
      }
    }
    const texts = [...BUG_FIELDS.map((field) => fields[field]), body];
    const mentions = people.data
      ? [
          ...collectMentions(texts, people.data, picked),
          ...keptMentions(
            post.mentions ?? [],
            texts,
            people.data,
            new Map(
              (everyone.data ?? []).map((person) => [person.id, person.name]),
            ),
          ),
        ]
      : null;
    const hasTextChanged = Object.keys(changes).length > 0;
    const hasMentionsChanged =
      mentions !== null && !sameMentions(mentions, post.mentions ?? []);
    if (!hasTextChanged && !hasMentionsChanged) {
      onDone();
      return;
    }
    update.mutate(mentions === null ? changes : { ...changes, mentions }, {
      onSuccess: onDone,
      onError: (error) => handleError(error),
    });
  };

  return (
    <form
      onSubmit={handleSubmit}
      aria-label={text.post.editPost}
      className="flex flex-col gap-3 rounded-xl border-[1.5px] border-[#1C1B19] bg-white p-4"
    >
      <PostTextFields
        formId={formId}
        hasBugFields={isBug}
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
        onMention={(personId) =>
          setPicked((current) => new Set(current).add(personId))
        }
        postCode={post.code}
      />
      <div className="flex flex-wrap items-center justify-end gap-2">
        <button
          type="button"
          onClick={onDone}
          className="min-h-10 rounded-lg border border-[#C9C5BC] bg-white px-3.5 py-1.5 hover:bg-[#FAF9F6]"
        >
          {text.post.cancel}
        </button>
        <button
          type="submit"
          disabled={update.isPending}
          className="min-h-10 rounded-lg bg-[#1C1B19] px-4 py-1.5 font-semibold text-white disabled:opacity-60"
        >
          {text.post.save}
        </button>
      </div>
    </form>
  );
}
