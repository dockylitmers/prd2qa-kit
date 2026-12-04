import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";

import {
  buildPrd2qaLoginHref,
  PRD2QA_LANG_COOKIE,
  PRD2QA_TOKEN_COOKIE,
} from "@/features/prd2qa/lib/routes";
import {
  callPrd2qaApi,
  getPrd2qaData,
  Prd2qaApiError,
} from "@/features/prd2qa/lib/server-api";
import type { Prd2qaUser } from "@/features/prd2qa/types/api";
import type { Prd2qaLang } from "@/features/prd2qa/types/content";

export type Prd2qaSession = { token: string; user: Prd2qaUser };

/** The language the device picked (a cookie, so pages render in it). */
export async function readPrd2qaLang(): Promise<Prd2qaLang> {
  const value = (await cookies()).get(PRD2QA_LANG_COOKIE)?.value;
  return value === "en" ? "en" : "ko";
}

/**
 * The signed-in board user, asked of the API once per request. Null when
 * there is no session cookie or the API no longer accepts its token; any
 * other API failure is thrown so the page shows an error, not the login.
 */
export const getPrd2qaSession = cache(
  async (): Promise<Prd2qaSession | null> => {
    const token = (await cookies()).get(PRD2QA_TOKEN_COOKIE)?.value;
    if (!token) return null;
    try {
      const user = await getPrd2qaData<Prd2qaUser>("/me", token);
      return { token, user };
    } catch (error) {
      if (error instanceof Prd2qaApiError && error.status === 401) return null;
      throw error;
    }
  },
);

/**
 * Whether the board has no active admin yet, so the login offers a host app
 * super administrator to start it. Any failure keeps that offer hidden; the
 * email login still works.
 */
export async function readPrd2qaNeedsAdmin(): Promise<boolean> {
  try {
    const response = await callPrd2qaApi("/bootstrap/status");
    if (!response.ok) return false;
    const json = (await response.json()) as { data?: { needsAdmin?: unknown } };
    return json.data?.needsAdmin === true;
  } catch {
    return false;
  }
}

/** Content is read and drawn only after this passes. */
export async function requirePrd2qaSession(next?: string) {
  const session = await getPrd2qaSession();
  if (!session) redirect(buildPrd2qaLoginHref(next));
  return session;
}
