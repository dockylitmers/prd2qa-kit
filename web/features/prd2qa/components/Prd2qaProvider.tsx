"use client";

import { createContext, type ReactNode, use, useMemo } from "react";

import { type Prd2qaText, prd2qaText } from "@/features/prd2qa/lib/text";
import type { Prd2qaUser } from "@/features/prd2qa/types/api";
import type { Prd2qaLang } from "@/features/prd2qa/types/content";

type Prd2qaContextValue = {
  lang: Prd2qaLang;
  text: Prd2qaText;
  /** Null only on the login page. */
  user: Prd2qaUser | null;
};

const Prd2qaContext = createContext<Prd2qaContextValue | null>(null);

type Props = {
  lang: Prd2qaLang;
  user: Prd2qaUser | null;
  children: ReactNode;
};

export function Prd2qaProvider({ lang, user, children }: Props) {
  const value = useMemo(
    () => ({ lang, text: prd2qaText[lang], user }),
    [lang, user],
  );
  return <Prd2qaContext value={value}>{children}</Prd2qaContext>;
}

export function usePrd2qa() {
  const value = use(Prd2qaContext);
  if (!value) throw new Error("usePrd2qa needs a Prd2qaProvider");
  return value;
}

/** The signed-in user; board pages render only after the session check. */
export function useBoardUser() {
  const { user } = usePrd2qa();
  if (!user) throw new Error("useBoardUser needs a signed-in board page");
  return user;
}
