import { headers as incomingHeaders } from "next/headers";

import { mockPrd2qaApi } from "@/features/prd2qa/lib/mock-api";
import { signClientIpHeaders } from "@/features/prd2qa/host";

type Env = Record<string, string | undefined>;

const ABSOLUTE_URL = /^https?:\/\//i;

/**
 * The NestJS API this deployment already talks to: the /api/v1 proxy
 * target, else an absolute public API URL. No new setting.
 */
export function resolvePrd2qaApiBase(env: Env = process.env): string | null {
  const candidates = [
    env.API_PROXY_TARGET,
    env.NEXT_PUBLIC_API_URL_WEB,
    env.NEXT_PUBLIC_API_URL,
  ];
  for (const candidate of candidates) {
    const value = candidate?.trim();
    if (value && ABSOLUTE_URL.test(value)) return value.replace(/\/+$/, "");
  }
  return null;
}

/** Local development with no API configured answers from sample data. */
export function isPrd2qaMock(env: Env = process.env) {
  return env.NODE_ENV !== "production" && !resolvePrd2qaApiBase(env);
}

export type Prd2qaCall = {
  method?: string;
  token?: string;
  body?: BodyInit | null;
  contentType?: string | null;
  /** Query string including `?`, or empty. */
  search?: string;
};

/** The browser request this call is made for; none outside a request. */
async function readIncomingHeaders() {
  try {
    return await incomingHeaders();
  } catch {
    return null;
  }
}

/**
 * One request to the board API, `/prd2qa<path>`, with the session token and,
 * as the app's /api/v1 proxy sends, the browser's address signed with
 * API_PROXY_SECRET: the API's per-address limits and activity log then see
 * the browser, not this host's changing egress addresses.
 */
export async function callPrd2qaApi(
  path: string,
  { method = "GET", token, body, contentType, search = "" }: Prd2qaCall = {},
): Promise<Response> {
  const headers = new Headers({ Accept: "application/json" });
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (contentType) headers.set("Content-Type", contentType);

  if (isPrd2qaMock()) {
    return mockPrd2qaApi(`${path}${search}`, { method, headers, body });
  }
  const incoming = await readIncomingHeaders();
  const signed = incoming ? signClientIpHeaders(incoming) : null;
  for (const [name, value] of Object.entries(signed ?? {})) {
    headers.set(name, value);
  }
  const base = resolvePrd2qaApiBase();
  if (!base) {
    throw new Error(
      "[prd2qa] Set API_PROXY_TARGET or NEXT_PUBLIC_API_URL to the API for this environment.",
    );
  }
  return fetch(`${base}/prd2qa${path}${search}`, {
    method,
    headers,
    body,
    cache: "no-store",
  });
}

export class Prd2qaApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "Prd2qaApiError";
  }
}

/** A read for server rendering: the `data` of the API's response envelope. */
export async function getPrd2qaData<T>(
  path: string,
  token: string,
  query: Record<string, string> = {},
) {
  const params = new URLSearchParams(query).toString();
  const response = await callPrd2qaApi(path, {
    token,
    search: params ? `?${params}` : "",
  });
  if (!response.ok) {
    throw new Prd2qaApiError(
      response.status,
      `[prd2qa] GET ${path} answered ${response.status}`,
    );
  }
  const json = (await response.json()) as { data: T };
  return json.data;
}
