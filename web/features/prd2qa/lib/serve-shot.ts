import { readFile } from "node:fs/promises";
import { NextResponse } from "next/server";

import { resolvePrd2qaPaths } from "@/features/prd2qa/lib/content-files";
import { getPrd2qaSession } from "@/features/prd2qa/lib/session";
import { resolveShotFile } from "@/features/prd2qa/lib/shot-files";

function errorResponse(status: number, message: string) {
  return NextResponse.json(
    { statusCode: status, message, data: null },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}

/**
 * A screenshot, to a signed-in board user only: shots show the service's
 * screens and live with the content, not in the public folder. `private`
 * keeps shared caches from handing it to anyone else.
 */
export async function servePrd2qaShot(
  segments: string[],
  shotsDir = resolvePrd2qaPaths().shotsDir,
) {
  if (!(await getPrd2qaSession())) {
    return errorResponse(401, "Unauthorized");
  }
  const file = resolveShotFile(shotsDir, segments);
  if (!file) return errorResponse(404, "Not found");
  try {
    return new Response(new Uint8Array(await readFile(file)), {
      headers: {
        "Content-Type": "image/webp",
        "Cache-Control": "private, max-age=3600",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return errorResponse(404, "Not found");
  }
}
