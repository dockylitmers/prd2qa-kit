/**
 * Everything the QA board's web feature takes from the host Next.js app, in
 * one place. Point each export at your app's code, or write a small version
 * here. Besides these, the components use shadcn/ui (`@/components/ui/
 * alert-dialog`, `dropdown-menu`, `popover`) and `cn` from `@/lib/utils`.
 */

/**
 * `ApiResponse<T>`: the API's envelope, `{ statusCode, message, data }`.
 */
export type { ApiResponse } from "@/lib/api/types";

/**
 * `signClientIpHeaders(headers)`: signs the browser's address for the API,
 * so its rate limits see the browser and not this host. Return null when
 * your API does not need it (the board then sends no such header):
 *
 *   export const signClientIpHeaders = (_h: Pick<Headers, "get">) => null;
 */
export { signClientIpHeaders } from "@/lib/api/api-proxy";

/**
 * Hosts that serve no admin app, so the login page does not offer the
 * "start as the first admin" button there. Comma-separated host names in
 * PRD2QA_NO_ADMIN_APP_HOSTS, e.g. "www.example.com,example.com".
 */
export function isNoAdminAppHost(host: string | null | undefined): boolean {
  if (!host) return false;
  const name = host.toLowerCase().replace(/:\d+$/, "");
  return (process.env.PRD2QA_NO_ADMIN_APP_HOSTS ?? "")
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean)
    .includes(name);
}
