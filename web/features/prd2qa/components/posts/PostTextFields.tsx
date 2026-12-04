"use client";

import type { ReactNode } from "react";

import { MentionTextarea } from "@/features/prd2qa/components/mentions/MentionTextarea";
import { usePrd2qa } from "@/features/prd2qa/components/Prd2qaProvider";
import {
  BUG_FIELDS,
  type BugFieldValues,
} from "@/features/prd2qa/lib/post-fields";

const BOX =
  "w-full resize-y rounded-lg border border-[#C9C5BC] px-3 py-2.5 font-normal placeholder:text-[#8A877F]";

export type PostTextFieldsProps = {
  formId: string;
  /** Bug fields are shown for a bug only. */
  hasBugFields: boolean;
  title: string;
  onTitleChange: (title: string) => void;
  isTitleMissing: boolean;
  fields: BugFieldValues;
  onFieldsChange: (fields: BugFieldValues) => void;
  body: string;
  onBodyChange: (body: string) => void;
  /** Says under the text what happens to a non-bug's bug fields. */
  bodyNote?: string;
  onMention: (personId: string) => void;
  /** The post being changed, left out of its own `#` list. */
  postCode?: string;
  /** The post's picks (type, device, screen…), right under the title. */
  picks?: ReactNode;
};

/**
 * A post's title and text, the same in a new post and when it is changed:
 * a large one-line title as in a document, the picks under it, then the
 * text. Every text box takes `@` and `#`.
 */
export function PostTextFields({
  formId,
  hasBugFields,
  title,
  onTitleChange,
  isTitleMissing,
  fields,
  onFieldsChange,
  body,
  onBodyChange,
  bodyNote,
  onMention,
  postCode,
  picks,
}: PostTextFieldsProps) {
  const { text } = usePrd2qa();

  return (
    <>
      <div className="flex flex-col gap-1">
        <label htmlFor={`${formId}-title`} className="sr-only">
          {text.post.title}
        </label>
        <input
          id={`${formId}-title`}
          type="text"
          value={title}
          placeholder={text.post.title}
          aria-invalid={isTitleMissing || undefined}
          aria-describedby={
            isTitleMissing ? `${formId}-title-error` : undefined
          }
          onChange={(event) => onTitleChange(event.target.value)}
          className="min-h-12 w-full border-0 border-b border-[#E3E1DA] bg-transparent px-0.5 pb-1.5 text-[22px] leading-tight font-bold outline-none placeholder:font-semibold placeholder:text-[#A8A59D] focus:border-[#1C1B19] aria-invalid:border-[#B4232A]"
        />
        {isTitleMissing ? (
          <span
            id={`${formId}-title-error`}
            className="text-[13px] text-[#9C1C22]"
          >
            {text.post.titleRequired}
          </span>
        ) : null}
      </div>

      {picks}

      {hasBugFields
        ? BUG_FIELDS.map((field) => (
            <div key={field} className="flex flex-col gap-1">
              <label htmlFor={`${formId}-${field}`} className="font-semibold">
                {text.post.bugFields[field]}
              </label>
              <MentionTextarea
                id={`${formId}-${field}`}
                rows={field === "steps" ? 3 : 2}
                value={fields[field]}
                placeholder={text.post.bugFieldHints[field]}
                onChange={(value) =>
                  onFieldsChange({ ...fields, [field]: value })
                }
                onMention={onMention}
                postCode={postCode}
                className={BOX}
              />
            </div>
          ))
        : null}

      <div className="flex flex-col gap-1">
        <label htmlFor={`${formId}-body`} className="font-semibold">
          {hasBugFields ? text.post.moreDetails : text.post.body}
        </label>
        <MentionTextarea
          id={`${formId}-body`}
          rows={hasBugFields ? 3 : 4}
          value={body}
          aria-describedby={bodyNote ? `${formId}-note` : undefined}
          onChange={onBodyChange}
          onMention={onMention}
          postCode={postCode}
          className={BOX}
        />
        {bodyNote ? (
          <span id={`${formId}-note`} className="text-[13px] text-[#4D4B46]">
            {bodyNote}
          </span>
        ) : null}
      </div>
    </>
  );
}
