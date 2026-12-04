"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";

import { usePrd2qa } from "@/features/prd2qa/components/Prd2qaProvider";
import {
  PRD2QA_BASE_PATH,
  PRD2QA_LANG_COOKIE,
  PRD2QA_LANG_MAX_AGE,
} from "@/features/prd2qa/lib/routes";
import type { Prd2qaLang } from "@/features/prd2qa/types/content";
import { cn } from "@/lib/utils";

const OPTIONS: { lang: Prd2qaLang; label: string }[] = [
  { lang: "ko", label: "한" },
  { lang: "en", label: "EN" },
];

/** Remembers the choice on this device and redraws the page in it. */
export function LangToggle() {
  const { lang, text } = usePrd2qa();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const handlePick = (next: Prd2qaLang) => {
    if (next === lang) return;
    // biome-ignore lint/suspicious/noDocumentCookie: a plain preference cookie the server reads to pick the language
    document.cookie = `${PRD2QA_LANG_COOKIE}=${next}; path=${PRD2QA_BASE_PATH}; max-age=${PRD2QA_LANG_MAX_AGE}; samesite=lax`;
    startTransition(() => router.refresh());
  };

  return (
    <fieldset
      aria-busy={isPending}
      className="min-w-0 inline-flex rounded-lg bg-[#EAE8E1] p-[3px]"
    >
      <legend className="sr-only">{text.language}</legend>
      {OPTIONS.map((option) => {
        const isActive = option.lang === lang;
        return (
          <button
            key={option.lang}
            type="button"
            lang={option.lang}
            aria-pressed={isActive}
            onClick={() => handlePick(option.lang)}
            className={cn(
              "min-h-8 min-w-10 rounded-md px-2.5 py-0.5 text-sm font-semibold text-[#1C1B19]",
              isActive ? "bg-white" : "bg-transparent hover:bg-white/60",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </fieldset>
  );
}
