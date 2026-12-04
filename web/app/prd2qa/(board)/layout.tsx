import type { ReactNode } from "react";

import { BoardHeader } from "@/features/prd2qa/components/BoardHeader";
import { LoginRedirect } from "@/features/prd2qa/components/LoginRedirect";
import { Prd2qaProvider } from "@/features/prd2qa/components/Prd2qaProvider";
import { getBoardContent } from "@/features/prd2qa/lib/board-content";
import {
  getPrd2qaSession,
  readPrd2qaLang,
} from "@/features/prd2qa/lib/session";
import { pick } from "@/features/prd2qa/lib/view-models";

// Every board page checks the session with the API before reading content
// (requirePrd2qaSession, which redirects to the login with the page's own
// address). Without a session this layout drops the page as well.
export const dynamic = "force-dynamic";

type Props = {
  children: ReactNode;
};

export default async function BoardLayout({ children }: Props) {
  const [session, lang] = await Promise.all([
    getPrd2qaSession(),
    readPrd2qaLang(),
  ]);
  if (!session) return <LoginRedirect />;
  const { content } = getBoardContent();

  return (
    <Prd2qaProvider lang={lang} user={session.user}>
      <BoardHeader serviceName={pick(content.project.name, lang)} />
      <main>{children}</main>
    </Prd2qaProvider>
  );
}
