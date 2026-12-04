"use client";

import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  ChevronDown,
  Plus,
} from "lucide-react";
import { type ReactNode, useMemo, useState } from "react";
import { toast } from "sonner";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { usePrd2qa } from "@/features/prd2qa/components/Prd2qaProvider";
import { StoryForm } from "@/features/prd2qa/components/stories/StoryForm";
import {
  useBoardErrorHandler,
  useDeleteStory,
  useMoveStories,
  useSaveStory,
} from "@/features/prd2qa/hooks/usePrd2qaBoard";
import {
  type MergedStory,
  mergeStories,
  moveStory,
  storyDeleteCall,
  storyFailureOf,
  storySaveCall,
  storySteps,
  storyTitle,
} from "@/features/prd2qa/lib/stories";
import type { StoryFields, StoryRecord } from "@/features/prd2qa/types/api";
import type {
  ScreenBoxModel,
  StoryboardAreaModel,
} from "@/features/prd2qa/types/view";
import { cn } from "@/lib/utils";

const STORY_LIMIT = 3;
const NEW_STORY = "new";
const SMALL_BUTTON =
  "inline-flex min-h-9 flex-none items-center justify-center gap-1 rounded-md border border-[#C9C5BC] bg-white px-2.5 text-[13px] hover:bg-[#FAF9F6] disabled:opacity-40";

export type KeyStoriesProps = {
  area: StoryboardAreaModel;
  /** The board's story rows for this area. */
  rows: StoryRecord[];
  /** Every screen by ID; a step whose screen is gone is skipped. */
  screens: ReadonlyMap<string, ScreenBoxModel>;
  renderBox: (screen: ScreenBoxModel, className?: string) => ReactNode;
};

/**
 * The area's key user stories: the first three with the rest folded, and
 * for anyone signed in an edit mode to add, change, delete and move them.
 * Every change is saved at once for everyone.
 */
export function KeyStories({
  area,
  rows,
  screens,
  renderBox,
}: KeyStoriesProps) {
  const { lang, text, user } = usePrd2qa();
  const copy = text.storyEdit;
  const handleError = useBoardErrorHandler();
  const save = useSaveStory();
  const remove = useDeleteStory();
  const move = useMoveStories();
  const [isOpen, setIsOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  // The story whose form is open, by key, or NEW_STORY.
  const [formKey, setFormKey] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  // The story the delete question is about; kept while the question closes.
  const [deleting, setDeleting] = useState<MergedStory | null>(null);
  const [isConfirming, setIsConfirming] = useState(false);

  const stories = useMemo(
    () => mergeStories(area.stories, rows),
    [area.stories, rows],
  );
  if (stories.length === 0 && area.screens.length === 0) return null;

  const shown = isEditing || isOpen ? stories : stories.slice(0, STORY_LIMIT);
  const hidden = isEditing ? 0 : Math.max(0, stories.length - STORY_LIMIT);
  const isBusy = move.isPending || remove.isPending;

  const openForm = (key: string | null) => {
    setFormKey(key);
    setSaveError(null);
  };
  const handleEditing = () => {
    setIsEditing((editing) => !editing);
    openForm(null);
  };
  const handleSave = (story: MergedStory | null, fields: StoryFields) => {
    setSaveError(null);
    save.mutate(storySaveCall(area.id, story, fields, stories), {
      onSuccess: () => openForm(null),
      onError: (error) => {
        const failure = storyFailureOf(error);
        if (failure === "session") {
          handleError(error);
        } else if (failure === "gone") {
          openForm(null);
          toast.warning(copy.storyGone);
        } else {
          setSaveError(failure === "busy" ? copy.storyBusy : copy.saveFailed);
        }
      },
    });
  };
  // A move or delete that fails leaves the list as the board has it now.
  const handleActionError = (error: unknown) => {
    const failure = storyFailureOf(error);
    if (failure === "gone") toast.warning(copy.storyGone);
    else if (failure === "busy") toast.warning(copy.storyBusyAction);
    else handleError(error, copy.actionFailed);
  };
  const handleMove = (index: number, delta: -1 | 1) => {
    const items = moveStory(stories, index, delta);
    if (items.length === 0) return;
    move.mutate({ area: area.id, items }, { onError: handleActionError });
  };
  const askDelete = (story: MergedStory) => {
    setDeleting(story);
    setIsConfirming(true);
  };
  const handleDelete = () => {
    setIsConfirming(false);
    if (!deleting) return;
    remove.mutate(storyDeleteCall(area.id, deleting), {
      onError: handleActionError,
    });
  };

  const form = (story: MergedStory | null) => (
    <StoryForm
      label={story ? copy.editStory : copy.newStory}
      initial={
        story
          ? {
              titleKo: story.titleKo,
              titleEn: story.titleEn ?? "",
              steps: story.steps,
            }
          : undefined
      }
      screens={area.screens}
      screenNames={screens}
      isSaving={save.isPending}
      saveError={saveError}
      onSave={(fields) => handleSave(story, fields)}
      onCancel={() => openForm(null)}
    />
  );

  return (
    <section aria-labelledby="stories-h" className="flex flex-col gap-2.5">
      <div className="flex min-h-10 flex-wrap items-center gap-2.5">
        <h2 id="stories-h" className="text-[17px] font-bold">
          {text.storyboardPage.stories}
        </h2>
        {user ? (
          <button
            type="button"
            aria-pressed={isEditing}
            onClick={handleEditing}
            className={cn(
              "ml-auto min-h-10 rounded-lg px-3.5 py-1.5",
              isEditing
                ? "bg-[#1C1B19] font-semibold text-white"
                : "border border-[#C9C5BC] bg-white hover:bg-[#FAF9F6]",
            )}
          >
            {isEditing ? copy.done : copy.edit}
          </button>
        ) : null}
      </div>

      <div className="overflow-hidden rounded-xl border border-[#E3E1DA] bg-white">
        {stories.length === 0 && !isEditing ? (
          <p className="px-4 py-3 text-[#4D4B46]">{copy.noStories}</p>
        ) : null}
        <ul aria-label={text.storyboardPage.stories}>
          {shown.map((story, index) => {
            const title = storyTitle(story, lang);
            return (
              <li
                key={story.key}
                aria-label={title}
                className={cn(index > 0 && "border-t border-[#ECEAE4]")}
              >
                {formKey === story.key ? (
                  <div className="p-2">{form(story)}</div>
                ) : (
                  <div className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:gap-4">
                    <span className="flex-none font-semibold sm:w-[200px]">
                      {title}
                    </span>
                    <ol className="-mx-4 flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0 sm:pb-0">
                      {storySteps(story.steps, screens).map(
                        (step, stepIndex) => (
                          <li
                            // biome-ignore lint/suspicious/noArrayIndexKey: a story may pass a screen twice; steps never move here
                            key={`${step.id}-${stepIndex}`}
                            className="flex flex-none items-center gap-1.5"
                          >
                            {stepIndex > 0 ? (
                              <ArrowRight
                                aria-hidden
                                className="size-[18px] text-[#8A877F]"
                              />
                            ) : null}
                            {renderBox(step, "w-44")}
                          </li>
                        ),
                      )}
                    </ol>
                    {isEditing ? (
                      <div className="flex flex-none flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          aria-label={`${copy.moveUp}: ${title}`}
                          disabled={index === 0 || isBusy}
                          onClick={() => handleMove(index, -1)}
                          className={cn(SMALL_BUTTON, "w-9 px-0")}
                        >
                          <ArrowUp aria-hidden className="size-4" />
                        </button>
                        <button
                          type="button"
                          aria-label={`${copy.moveDown}: ${title}`}
                          disabled={index === stories.length - 1 || isBusy}
                          onClick={() => handleMove(index, 1)}
                          className={cn(SMALL_BUTTON, "w-9 px-0")}
                        >
                          <ArrowDown aria-hidden className="size-4" />
                        </button>
                        <button
                          type="button"
                          aria-label={`${copy.change}: ${title}`}
                          onClick={() => openForm(story.key)}
                          className={SMALL_BUTTON}
                        >
                          {copy.change}
                        </button>
                        <button
                          type="button"
                          aria-label={`${copy.delete}: ${title}`}
                          disabled={isBusy}
                          onClick={() => askDelete(story)}
                          className={cn(
                            SMALL_BUTTON,
                            "border-[#E2B4B6] text-[#9C1C22] hover:bg-[#FBEDEE]",
                          )}
                        >
                          {copy.delete}
                        </button>
                      </div>
                    ) : null}
                  </div>
                )}
              </li>
            );
          })}
        </ul>

        {isEditing ? (
          formKey === NEW_STORY ? (
            <div
              className={cn(
                "p-2",
                shown.length > 0 && "border-t border-[#ECEAE4]",
              )}
            >
              {form(null)}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => openForm(NEW_STORY)}
              className={cn(
                "flex min-h-11 w-full items-center justify-center gap-1.5 bg-[#FAF9F6] font-semibold hover:bg-[#F3F1EC]",
                shown.length > 0 && "border-t border-[#ECEAE4]",
              )}
            >
              <Plus aria-hidden className="size-4" />
              {copy.add}
            </button>
          )
        ) : hidden > 0 ? (
          <button
            type="button"
            aria-expanded={isOpen}
            onClick={() => setIsOpen((open) => !open)}
            className="flex min-h-11 w-full items-center justify-center gap-1.5 border-t border-[#ECEAE4] bg-[#FAF9F6] font-semibold"
          >
            {isOpen
              ? text.storyboardPage.less
              : text.storyboardPage.more(hidden)}
            <ChevronDown
              aria-hidden
              className={cn("size-3.5", isOpen && "rotate-180")}
            />
          </button>
        ) : null}
      </div>

      <AlertDialog open={isConfirming} onOpenChange={setIsConfirming}>
        <AlertDialogContent aria-describedby={undefined} className="max-w-sm">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-base">
              {deleting ? copy.deleteQuestion(storyTitle(deleting, lang)) : ""}
            </AlertDialogTitle>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="min-h-10 rounded-lg border border-[#C9C5BC] bg-white px-3.5 hover:bg-[#FAF9F6]">
              {copy.cancel}
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="min-h-10 rounded-lg bg-[#B4232A] px-4 font-semibold text-white hover:bg-[#9C1C22]"
            >
              {copy.delete}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
