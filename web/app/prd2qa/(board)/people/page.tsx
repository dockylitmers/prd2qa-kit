import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { PeopleView } from "@/features/prd2qa/components/PeopleView";
import { prd2qaPaths } from "@/features/prd2qa/lib/routes";
import { loadInitial } from "@/features/prd2qa/lib/server-initial";
import {
  readPrd2qaLang,
  requirePrd2qaSession,
} from "@/features/prd2qa/lib/session";
import { prd2qaText } from "@/features/prd2qa/lib/text";
import type { Prd2qaPerson } from "@/features/prd2qa/types/api";

export async function generateMetadata(): Promise<Metadata> {
  return { title: prd2qaText[await readPrd2qaLang()].people };
}

export default async function PeoplePage() {
  const session = await requirePrd2qaSession(prd2qaPaths.people);
  if (session.user.role !== "admin") redirect(prd2qaPaths.storyboard());
  const people = await loadInitial<Prd2qaPerson[]>("/people", session.token);

  return <PeopleView initialPeople={people} />;
}
