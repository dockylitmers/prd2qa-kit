import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import { getBoardContent } from "@/features/prd2qa/lib/board-content";
import {
  HOST_ADMIN_TOKEN_COOKIE,
  PRD2QA_BASE_PATH,
  PRD2QA_TOKEN_COOKIE,
  PRD2QA_TOKEN_MAX_AGE,
} from "@/features/prd2qa/lib/routes";
import { callPrd2qaApi } from "@/features/prd2qa/lib/server-api";
import type { Prd2qaUser } from "@/features/prd2qa/types/api";

const BODYLESS = new Set(["GET", "HEAD"]);
// A segment like ".." would step out of /prd2qa on the API.
const UNSAFE_SEGMENT = /^\.{1,2}$/;
const JSON_CONTENT_TYPE = /^application\/json\s*(;|$)/i;
/**
 * API paths whose answers carry a token, by first segment, and the calls
 * under each that may pass the forwarder. The API matches paths in any case,
 * so the segment is compared in lower case; sign-in and the admin start have
 * their own handlers, which keep the token in the httpOnly cookie.
 */
const TOKEN_PATHS: ReadonlyMap<string, readonly string[]> = new Map([
  ["auth", ["code"]],
  ["bootstrap", ["status"]],
]);

/** The API's answer as it is: status, JSON body, nothing cached. */
export function passThrough(response: Response) {
  const headers = new Headers({ "Cache-Control": "no-store" });
  const contentType = response.headers.get("content-type");
  if (contentType) headers.set("Content-Type", contentType);
  return new Response(response.body, { status: response.status, headers });
}

function errorResponse(status: number, message: string) {
  return NextResponse.json(
    { statusCode: status, message, data: null },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}

/**
 * The host the browser addressed, as Next checks server actions against
 * CSRF: X-Forwarded-Host (its first value) from a proxy in front, else
 * Host. nextUrl.host also counts, but alone it can name another host than
 * the browser used (`next dev -H 127.0.0.1` reports localhost).
 */
function addressedHosts(request: NextRequest) {
  const forwarded = request.headers
    .get("x-forwarded-host")
    ?.split(",")[0]
    ?.trim();
  const host = forwarded || request.headers.get("host")?.trim();
  return [host, request.nextUrl.host]
    .filter((value): value is string => Boolean(value))
    .map((value) => value.toLowerCase());
}

/**
 * Whether a call that changes something came from a board page on this
 * host. Browsers send Origin with every such call, so a missing one is
 * refused like a foreign one, before any cookie is spent.
 */
function isSameHostCall(request: NextRequest) {
  if (BODYLESS.has(request.method.toUpperCase())) return true;
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    return addressedHosts(request).includes(new URL(origin).host);
  } catch {
    return false;
  }
}

function isTokenPath(segments: string[]) {
  const allowed = TOKEN_PATHS.get(segments[0].toLowerCase());
  return (
    allowed !== undefined &&
    !(segments.length === 2 && allowed.includes(segments[1]))
  );
}

function isScreenStatusPath(segments: string[]) {
  return (
    segments.length === 3 &&
    segments[0].toLowerCase() === "screens" &&
    segments[2].toLowerCase() === "status"
  );
}

/**
 * A screen status change carries the screen's TC ids from the content on
 * this host, not from the browser: the API accepts "done" only when all of
 * them passed, so a shorter list must not reach it. Null for a screen the
 * board does not have or a body that is not JSON.
 */
function withContentTcIds(screenId: string, body: string) {
  const screen = getBoardContent().content.screens.find(
    (candidate) => candidate.id === screenId,
  );
  if (!screen) return null;
  try {
    const { status } = JSON.parse(body) as { status?: unknown };
    return JSON.stringify({ status, tcIds: screen.tcs.map((tc) => tc.id) });
  } catch {
    return null;
  }
}

/**
 * Sends a browser call on to the API under /prd2qa with the session token
 * from the httpOnly cookie, so the token never reaches page scripts. Calls
 * that change something come from this host only and carry JSON only.
 */
export async function forwardPrd2qaRequest(
  request: NextRequest,
  segments: string[],
) {
  if (
    segments.length === 0 ||
    segments.some((s) => !s || UNSAFE_SEGMENT.test(s))
  ) {
    return errorResponse(400, "Bad path");
  }
  if (isTokenPath(segments)) return errorResponse(404, "Not found");
  if (!isSameHostCall(request)) return errorResponse(403, "Forbidden");

  const method = request.method.toUpperCase();
  // The type is checked before the body is read; a body with no type at all
  // is refused once it turns out not to be empty.
  const contentType = request.headers.get("content-type");
  if (
    !BODYLESS.has(method) &&
    (contentType
      ? !JSON_CONTENT_TYPE.test(contentType)
      : Number(request.headers.get("content-length") ?? 0) > 0)
  ) {
    return errorResponse(415, "JSON only");
  }
  let body = BODYLESS.has(method) ? "" : await request.text();
  if (body && !contentType) return errorResponse(415, "JSON only");
  if (body && isScreenStatusPath(segments)) {
    const filled = withContentTcIds(segments[1], body);
    if (!filled) return errorResponse(400, "Bad screen status");
    body = filled;
  }

  const response = await callPrd2qaApi(
    `/${segments.map(encodeURIComponent).join("/")}`,
    {
      method,
      token: request.cookies.get(PRD2QA_TOKEN_COOKIE)?.value,
      body: body || undefined,
      contentType: body ? "application/json" : null,
      search: request.nextUrl.search,
    },
  );
  return passThrough(response);
}

type SessionEnvelope = {
  statusCode: number;
  message: string;
  data: { token: string; user: Prd2qaUser };
};

/** Secure everywhere but local development, which runs on plain http. */
function sessionCookieSecure() {
  return process.env.NODE_ENV === "production";
}

/**
 * Keeps the board token the API returned in an httpOnly cookie; the browser
 * gets the user only.
 */
async function startBoardSession(response: Response) {
  if (!response.ok) return passThrough(response);

  const envelope = (await response.json()) as SessionEnvelope;
  const result = NextResponse.json(
    { ...envelope, data: { user: envelope.data.user } },
    { status: response.status, headers: { "Cache-Control": "no-store" } },
  );
  result.cookies.set(PRD2QA_TOKEN_COOKIE, envelope.data.token, {
    httpOnly: true,
    secure: sessionCookieSecure(),
    sameSite: "lax",
    path: PRD2QA_BASE_PATH,
    maxAge: PRD2QA_TOKEN_MAX_AGE,
  });
  return result;
}

/** Checks the emailed code with the API and starts the board session. */
export async function verifyPrd2qaLogin(request: NextRequest) {
  if (!isSameHostCall(request)) return errorResponse(403, "Forbidden");
  if (!JSON_CONTENT_TYPE.test(request.headers.get("content-type") ?? "")) {
    return errorResponse(415, "JSON only");
  }
  const response = await callPrd2qaApi("/auth/verify", {
    method: "POST",
    body: await request.text(),
    contentType: "application/json",
  });
  return startBoardSession(response);
}

/**
 * Makes the signed-in host app super administrator the board's first admin:
 * their admin app session cookie goes to the API as the Bearer token, so the
 * board never asks for a password. Without that cookie, or when the API no
 * longer accepts it, the answer is 401 and the page sends them to the admin
 * login; the session is not refreshed here. Another site's page must not
 * spend the admin cookie this host holds.
 */
export async function bootstrapPrd2qaAdmin(request: NextRequest) {
  if (!isSameHostCall(request)) return errorResponse(403, "Forbidden");
  const adminToken = request.cookies.get(HOST_ADMIN_TOKEN_COOKIE)?.value;
  if (!adminToken) return errorResponse(401, "Unauthorized");

  const response = await callPrd2qaApi("/bootstrap", {
    method: "POST",
    token: adminToken,
  });
  return startBoardSession(response);
}

export function logoutPrd2qa(request: NextRequest) {
  if (!isSameHostCall(request)) return errorResponse(403, "Forbidden");
  const result = NextResponse.json(
    { statusCode: 200, message: "OK", data: null },
    { headers: { "Cache-Control": "no-store" } },
  );
  result.cookies.set(PRD2QA_TOKEN_COOKIE, "", {
    httpOnly: true,
    secure: sessionCookieSecure(),
    sameSite: "lax",
    path: PRD2QA_BASE_PATH,
    maxAge: 0,
  });
  return result;
}
