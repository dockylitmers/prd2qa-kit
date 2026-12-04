"use client";

import { ArrowDown, ArrowUp, Plus, Search, X } from "lucide-react";
import { type FormEvent, useId, useState } from "react";

import { usePrd2qa } from "@/features/prd2qa/components/Prd2qaProvider";
import {
  checkStoryDraft,
  findScreens,
  STORY_MAX_STEPS,
  type StoryDraft,
  type StoryFormProblem,
} from "@/features/prd2qa/lib/stories";
import type { StoryFields } from "@/features/prd2qa/types/api";
import type { ScreenRef } from "@/features/prd2qa/types/view";

const EMPTY: StoryDraft = { titleKo: "", titleEn: "", steps: [] };
const FIELD =
  "min-h-[42px] rounded-lg border border-[#C9C5BC] bg-white px-3 py-2 font-normal aria-invalid:border-[#B4232A]";
const ICON_BUTTON =
  "inline-flex size-9 flex-none items-center justify-center rounded-md border border-[#C9C5BC] bg-white hover:bg-[#FAF9F6] disabled:opacity-40";

export type StoryFormProps = {
  /** The form's name for assistive tech: new story or edit story. */
  label: string;
  /** The story being changed; empty for a new one. */
  initial?: StoryDraft;
  /** The area's screens: what a step can be. */
  screens: ScreenRef[];
  /** Every screen by ID, to name a step from another area already chosen. */
  screenNames: ReadonlyMap<string, ScreenRef>;
  isSaving: boolean;
  /** Why the last save failed, shown in the form. */
  saveError: string | null;
  onSave: (fields: StoryFields) => void;
  onCancel: () => void;
};

/**
 * A story's titles and steps. Steps are picked from the area's screens by
 * name and can be moved or taken out; the same screen may come back later.
 */
export function StoryForm({
  label,
  initial = EMPTY,
  screens,
  screenNames,
  isSaving,
  saveError,
  onSave,
  onCancel,
}: StoryFormProps) {
  const { text } = usePrd2qa();
  const copy = text.storyEdit;
  const formId = useId();
  const [titleKo, setTitleKo] = useState(initial.titleKo);
  const [titleEn, setTitleEn] = useState(initial.titleEn);
  const [steps, setSteps] = useState(initial.steps);
  const [query, setQuery] = useState("");
  const [problem, setProblem] = useState<StoryFormProblem | null>(null);

  const matches = findScreens(screens, query);
  const isFull = steps.length >= STORY_MAX_STEPS;
  const message = problem ? copy.problems[problem] : saveError;
  const nameOf = (id: string) => screenNames.get(id)?.name ?? id;

  const changeSteps = (next: string[]) => {
    setSteps(next);
    setProblem(null);
  };
  const moveStep = (index: number, delta: -1 | 1) => {
    const next = [...steps];
    [next[index], next[index + delta]] = [next[index + delta], next[index]];
    changeSteps(next);
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const checked = checkStoryDraft({ titleKo, titleEn, steps });
    if ("problem" in checked) {
      setProblem(checked.problem);
      return;
    }
    onSave(checked.fields);
  };

  const isTitleProblem =
    problem === "titleRequired" || problem === "titleTooLong";

  return (
    <form
      onSubmit={handleSubmit}
      aria-label={label}
      noValidate
      className="flex flex-col gap-3 rounded-xl border-[1.5px] border-[#1C1B19] bg-white p-4"
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1 font-semibold">
          {copy.titleKo}
          <input
            type="text"
            value={titleKo}
            aria-invalid={isTitleProblem || undefined}
            aria-describedby={isTitleProblem ? `${formId}-message` : undefined}
            onChange={(event) => {
              setTitleKo(event.target.value);
              setProblem(null);
            }}
            className={FIELD}
          />
        </label>
        <label className="flex flex-col gap-1 font-semibold">
          {copy.titleEn}
          <input
            type="text"
            lang="en"
            value={titleEn}
            aria-invalid={problem === "titleEnTooLong" || undefined}
            onChange={(event) => {
              setTitleEn(event.target.value);
              setProblem(null);
            }}
            className={FIELD}
          />
        </label>
      </div>

      <fieldset className="flex min-w-0 flex-col gap-2">
        <legend className="mb-1 flex w-full items-baseline justify-between font-semibold">
          {copy.steps}
          <span className="text-[13px] font-medium text-[#4D4B46]">
            {copy.stepCount(steps.length, STORY_MAX_STEPS)}
          </span>
        </legend>

        {steps.length > 0 ? (
          <ol aria-label={copy.steps} className="flex flex-col gap-1.5">
            {steps.map((id, index) => (
              <li
                // biome-ignore lint/suspicious/noArrayIndexKey: a story may pass a screen twice
                key={`${id}-${index}`}
                className="flex min-h-11 items-center gap-2 rounded-lg border border-[#E3E1DA] bg-[#FAF9F6] py-1 pr-1 pl-3"
              >
                <span className="w-5 flex-none text-[13px] font-semibold text-[#4D4B46]">
                  {index + 1}
                </span>
                <span className="min-w-0 flex-1 truncate">{nameOf(id)}</span>
                <button
                  type="button"
                  aria-label={copy.stepUp(nameOf(id))}
                  disabled={index === 0}
                  onClick={() => moveStep(index, -1)}
                  className={ICON_BUTTON}
                >
                  <ArrowUp aria-hidden className="size-4" />
                </button>
                <button
                  type="button"
                  aria-label={copy.stepDown(nameOf(id))}
                  disabled={index === steps.length - 1}
                  onClick={() => moveStep(index, 1)}
                  className={ICON_BUTTON}
                >
                  <ArrowDown aria-hidden className="size-4" />
                </button>
                <button
                  type="button"
                  aria-label={copy.removeStep(nameOf(id))}
                  onClick={() =>
                    changeSteps(steps.filter((_, at) => at !== index))
                  }
                  className={ICON_BUTTON}
                >
                  <X aria-hidden className="size-4" />
                </button>
              </li>
            ))}
          </ol>
        ) : null}

        <div className="flex flex-col overflow-hidden rounded-lg border border-[#C9C5BC]">
          <label className="flex min-h-[42px] items-center gap-2 px-3">
            <Search aria-hidden className="size-4 flex-none text-[#6B6862]" />
            <span className="sr-only">{copy.findScreen}</span>
            <input
              type="search"
              value={query}
              placeholder={copy.findScreen}
              onChange={(event) => setQuery(event.target.value)}
              className="min-w-0 flex-1 bg-transparent py-2 outline-none placeholder:text-[#8A877F]"
            />
          </label>
          <ul className="flex max-h-56 flex-col overflow-y-auto border-t border-[#E3E1DA] py-1">
            {matches.length === 0 ? (
              <li className="px-3 py-2 text-[#6B6862]">{copy.noMatch}</li>
            ) : (
              matches.map((screen) => (
                <li key={screen.id}>
                  <button
                    type="button"
                    aria-label={copy.addStep(screen.name)}
                    disabled={isFull}
                    onClick={() => changeSteps([...steps, screen.id])}
                    className="flex min-h-10 w-full items-center gap-2 px-3 text-left hover:bg-[#FAF9F6] disabled:opacity-40"
                  >
                    <Plus aria-hidden className="size-4 flex-none" />
                    <span className="min-w-0 truncate">{screen.name}</span>
                  </button>
                </li>
              ))
            )}
          </ul>
        </div>
      </fieldset>

      {message ? (
        <p
          id={`${formId}-message`}
          role="alert"
          className="text-[13px] text-[#9C1C22]"
        >
          {message}
        </p>
      ) : null}

      <div className="flex flex-wrap justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="min-h-10 rounded-lg border border-[#C9C5BC] bg-white px-3.5 py-1.5 hover:bg-[#FAF9F6]"
        >
          {copy.cancel}
        </button>
        <button
          type="submit"
          disabled={isSaving}
          className="min-h-10 rounded-lg bg-[#1C1B19] px-4 py-1.5 font-semibold text-white disabled:opacity-60"
        >
          {copy.save}
        </button>
      </div>
    </form>
  );
}
