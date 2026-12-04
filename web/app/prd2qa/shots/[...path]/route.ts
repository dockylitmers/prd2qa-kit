import type { NextRequest } from "next/server";

import { servePrd2qaShot } from "@/features/prd2qa/lib/serve-shot";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ path: string[] }> };

export async function GET(_request: NextRequest, { params }: Context) {
  const { path } = await params;
  return servePrd2qaShot(path);
}
