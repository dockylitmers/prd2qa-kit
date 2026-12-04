import type { NextRequest } from "next/server";

import { bootstrapPrd2qaAdmin } from "@/features/prd2qa/lib/api-forward";

export const dynamic = "force-dynamic";

export function POST(request: NextRequest) {
  return bootstrapPrd2qaAdmin(request);
}
