import type { NextRequest } from "next/server";

import { logoutPrd2qa } from "@/features/prd2qa/lib/api-forward";

export const dynamic = "force-dynamic";

export function POST(request: NextRequest) {
  return logoutPrd2qa(request);
}
