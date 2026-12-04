import { getPrd2qaData } from "@/features/prd2qa/lib/server-api";
import type { Initial } from "@/features/prd2qa/types/view";

/**
 * API data for the first render. A failure leaves it to the browser, which
 * asks again and shows its own error, so the page still opens.
 */
export async function loadInitial<T>(
  path: string,
  token: string,
  query?: Record<string, string>,
): Promise<Initial<T>> {
  try {
    const data = await getPrd2qaData<T>(path, token, query);
    return { data, at: Date.now() };
  } catch {
    return undefined;
  }
}
