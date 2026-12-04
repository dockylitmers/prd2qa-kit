import type { Metadata } from "next";

import { NotificationsView } from "@/features/prd2qa/components/notifications/NotificationsView";
import { prd2qaPaths } from "@/features/prd2qa/lib/routes";
import {
  readPrd2qaLang,
  requirePrd2qaSession,
} from "@/features/prd2qa/lib/session";
import { prd2qaText } from "@/features/prd2qa/lib/text";

export async function generateMetadata(): Promise<Metadata> {
  return { title: prd2qaText[await readPrd2qaLang()].notifications };
}

export default async function NotificationsPage() {
  await requirePrd2qaSession(prd2qaPaths.notifications);
  return <NotificationsView />;
}
