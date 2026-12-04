"use client";

import { Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  useBoardUser,
  usePrd2qa,
} from "@/features/prd2qa/components/Prd2qaProvider";
import {
  useBoardErrorHandler,
  useDeleteComment,
} from "@/features/prd2qa/hooks/usePrd2qaBoard";
import { canDeleteComment } from "@/features/prd2qa/lib/permissions";
import type { Prd2qaActor } from "@/features/prd2qa/types/api";

/**
 * A comment's delete button, for its author and admins, with a question
 * first: a deleted comment is gone for good.
 */
export function CommentDeleteButton({
  postCode,
  commentId,
  author,
}: {
  postCode: string;
  commentId: string;
  author: Prd2qaActor;
}) {
  const { text } = usePrd2qa();
  const user = useBoardUser();
  const remove = useDeleteComment(postCode);
  const handleError = useBoardErrorHandler();
  const [isConfirming, setIsConfirming] = useState(false);

  if (!canDeleteComment({ author }, user)) return null;

  const handleDelete = () =>
    remove.mutate(commentId, {
      onSuccess: () => toast.success(text.post.deleted),
      onError: (error) => handleError(error),
    });

  return (
    <>
      <button
        type="button"
        onClick={() => setIsConfirming(true)}
        disabled={remove.isPending}
        aria-label={text.post.deleteComment}
        title={text.post.deleteComment}
        className="-my-1 -mr-1.5 inline-flex size-8 items-center justify-center rounded-md text-[#8A877F] hover:bg-[#ECEAE3] hover:text-[#B4232A] disabled:opacity-60"
      >
        <Trash2 size={15} aria-hidden="true" />
      </button>
      <AlertDialog open={isConfirming} onOpenChange={setIsConfirming}>
        <AlertDialogContent className="max-w-sm">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-base">
              {text.post.deleteCommentQuestion}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {text.post.deleteCommentNote}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="min-h-10 rounded-lg border border-[#C9C5BC] bg-white px-3.5 hover:bg-[#FAF9F6]">
              {text.post.cancel}
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="min-h-10 rounded-lg bg-[#B4232A] px-4 font-semibold text-white hover:bg-[#9C1C22]"
            >
              {text.post.deleteComment}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
