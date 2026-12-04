import type { NextRequest } from "next/server";

import { forwardPrd2qaRequest } from "@/features/prd2qa/lib/api-forward";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ path: string[] }> };

async function forward(request: NextRequest, { params }: Context) {
  const { path } = await params;
  return forwardPrd2qaRequest(request, path);
}

export const GET = forward;
export const POST = forward;
export const PUT = forward;
export const PATCH = forward;
export const DELETE = forward;
