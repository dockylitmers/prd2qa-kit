"use client";

import { useEffect } from "react";

import { buildPrd2qaLoginHref } from "@/features/prd2qa/lib/routes";

/**
 * Sends a visitor without a session to the login, back to this address
 * afterwards. Rendered instead of the page, so nothing of it reaches them.
 */
export function LoginRedirect() {
  useEffect(() => {
    const { pathname, search } = window.location;
    window.location.replace(buildPrd2qaLoginHref(`${pathname}${search}`));
  }, []);
  return null;
}
