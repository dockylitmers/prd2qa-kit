"use client";

import { Loader2, Paperclip, X } from "lucide-react";
import { useId, useRef } from "react";

import { usePrd2qa } from "@/features/prd2qa/components/Prd2qaProvider";
import {
  useBoardErrorHandler,
  useUploadAttachment,
} from "@/features/prd2qa/hooks/usePrd2qaBoard";
import type { Attachment } from "@/features/prd2qa/types/api";

type Props = {
  attachments: Attachment[];
  onChange: (attachments: Attachment[]) => void;
};

/** Photos and videos go up as soon as they are picked; the post keeps their URLs. */
export function AttachmentPicker({ attachments, onChange }: Props) {
  const { text } = usePrd2qa();
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const upload = useUploadAttachment();
  const handleError = useBoardErrorHandler();

  const handleFiles = async (files: FileList | null) => {
    if (!files) return;
    const added: Attachment[] = [];
    for (const file of Array.from(files)) {
      try {
        added.push(await upload.mutateAsync(file));
      } catch (error) {
        handleError(error, text.post.uploadFailed);
      }
    }
    if (added.length > 0) onChange([...attachments, ...added]);
    if (inputRef.current) inputRef.current.value = "";
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <label
        htmlFor={inputId}
        className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-lg border border-[#C9C5BC] bg-white px-3 py-1.5 hover:bg-[#FAF9F6] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[#2347B8]"
      >
        {upload.isPending ? (
          <Loader2 aria-hidden className="size-4 animate-spin" />
        ) : (
          <Paperclip aria-hidden className="size-4" />
        )}
        {text.post.attach}
        <input
          ref={inputRef}
          id={inputId}
          type="file"
          accept="image/*,video/*"
          multiple
          className="sr-only"
          disabled={upload.isPending}
          onChange={(event) => handleFiles(event.target.files)}
        />
      </label>
      {attachments.map((attachment) => (
        <span
          key={attachment.url}
          className="inline-flex max-w-[220px] items-center gap-1 rounded-md border border-[#E3E1DA] bg-[#FAF9F6] py-0.5 pr-1 pl-2 text-[13px]"
        >
          <span className="truncate">{attachment.name}</span>
          <button
            type="button"
            aria-label={`${attachment.name} ${text.post.cancel}`}
            onClick={() =>
              onChange(attachments.filter((a) => a.url !== attachment.url))
            }
            className="inline-flex size-7 items-center justify-center rounded hover:bg-[#EFEDE7]"
          >
            <X aria-hidden className="size-3.5" />
          </button>
        </span>
      ))}
    </div>
  );
}
