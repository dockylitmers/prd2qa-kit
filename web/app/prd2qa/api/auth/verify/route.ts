import type { NextRequest } from "next/server";

import { verifyPrd2qaLogin } from "@/features/prd2qa/lib/api-forward";

export const dynamic = "force-dynamic";

export function POST(request: NextRequest) {
  return verifyPrd2qaLogin(request);
}
