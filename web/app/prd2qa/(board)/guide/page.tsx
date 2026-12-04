import type { Metadata } from "next";

import { GuideView } from "@/features/prd2qa/components/GuideView";
import { getGuide } from "@/features/prd2qa/lib/guide";
import { prd2qaPaths } from "@/features/prd2qa/lib/routes";
import {
  readPrd2qaLang,
  requirePrd2qaSession,
} from "@/features/prd2qa/lib/session";
import { prd2qaText } from "@/features/prd2qa/lib/text";

export const metadata: Metadata = { title: "Guide" };

export default async function GuidePage() {
  const [, lang] = await Promise.all([
    requirePrd2qaSession(prd2qaPaths.guide),
    readPrd2qaLang(),
  ]);

  return <GuideView markdown={getGuide(lang)} text={prd2qaText[lang]} />;
}
