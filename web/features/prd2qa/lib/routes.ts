export const PRD2QA_BASE_PATH = "/prd2qa";
export const PRD2QA_LOGIN_PATH = "/prd2qa/login";
/** Same-origin route handlers that pass board calls on to the API. */
export const PRD2QA_API_PATH = "/prd2qa/api";

/** httpOnly; scoped to /prd2qa so no other page or API call carries it. */
export const PRD2QA_TOKEN_COOKIE = "prd2qa_token";
export const PRD2QA_LANG_COOKIE = "prd2qa_lang";
export const PRD2QA_TOKEN_MAX_AGE = 14 * 24 * 60 * 60;
export const PRD2QA_LANG_MAX_AGE = 365 * 24 * 60 * 60;

/**
 * The host app's admin session: the API's httpOnly access cookie
 * (JWT_COOKIE_NAME), set on this host through the app's API proxy. Read only
 * to start a board that has no admin yet. Override with
 * PRD2QA_HOST_ADMIN_COOKIE (server env).
 */
export const HOST_ADMIN_TOKEN_COOKIE =
  process.env.PRD2QA_HOST_ADMIN_COOKIE?.trim() || "access_token";
/**
 * The host app's admin login, which brings a super administrator back to the
 * board login. Override with NEXT_PUBLIC_PRD2QA_HOST_ADMIN_LOGIN_PATH.
 */
export const HOST_ADMIN_LOGIN_HREF = `${
  process.env.NEXT_PUBLIC_PRD2QA_HOST_ADMIN_LOGIN_PATH?.trim() || "/admin/login"
}?next=${encodeURIComponent(PRD2QA_LOGIN_PATH)}`;

export const prd2qaPaths = {
  storyboard: (area?: string) =>
    area
      ? `/prd2qa/storyboard?area=${encodeURIComponent(area)}`
      : "/prd2qa/storyboard",
  screen: (screenId: string) =>
    `/prd2qa/screens/${encodeURIComponent(screenId)}`,
  prd: "/prd2qa/prd",
  discussions: "/prd2qa/discussions",
  /** A post opened on the discussions page; a comment of it, when given. */
  post: (code: string, commentId?: string | null) =>
    `/prd2qa/discussions?post=${encodeURIComponent(code)}${
      commentId ? `#${commentAnchor(commentId)}` : ""
    }`,
  notifications: "/prd2qa/notifications",
  guide: "/prd2qa/guide",
  people: "/prd2qa/people",
};

/** The element ID a comment carries, for links to it. */
export function commentAnchor(commentId: string) {
  return `comment-${commentId}`;
}

export function buildPrd2qaLoginHref(next?: string) {
  return next
    ? `${PRD2QA_LOGIN_PATH}?next=${encodeURIComponent(next)}`
    : PRD2QA_LOGIN_PATH;
}

/**
 * Where to go after login: a board page only, so the login link cannot send
 * anyone off-site.
 */
export function sanitizePrd2qaNext(next: string | undefined | null) {
  if (!next?.startsWith(`${PRD2QA_BASE_PATH}/`)) {
    return prd2qaPaths.storyboard();
  }
  if (
    next.includes("\\") ||
    next.startsWith(PRD2QA_LOGIN_PATH) ||
    next.startsWith(`${PRD2QA_API_PATH}/`)
  ) {
    return prd2qaPaths.storyboard();
  }
  return next;
}
