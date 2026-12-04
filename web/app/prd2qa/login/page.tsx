import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { AdminBootstrap } from "@/features/prd2qa/components/AdminBootstrap";
import { LangToggle } from "@/features/prd2qa/components/LangToggle";
import { LoginForm } from "@/features/prd2qa/components/LoginForm";
import { Prd2qaProvider } from "@/features/prd2qa/components/Prd2qaProvider";
import { getBoardContent } from "@/features/prd2qa/lib/board-content";
import { isNoAdminAppHost } from "@/features/prd2qa/host";
import { sanitizePrd2qaNext } from "@/features/prd2qa/lib/routes";
import {
  getPrd2qaSession,
  readPrd2qaLang,
  readPrd2qaNeedsAdmin,
} from "@/features/prd2qa/lib/session";
import { prd2qaText } from "@/features/prd2qa/lib/text";
import { pick } from "@/features/prd2qa/lib/view-models";

export const dynamic = "force-dynamic";

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata(): Promise<Metadata> {
  return { title: prd2qaText[await readPrd2qaLang()].login.title };
}

export default async function Prd2qaLoginPage({ searchParams }: Props) {
  const [params, lang, session, needsAdmin, requestHeaders] = await Promise.all(
    [
      searchParams,
      readPrd2qaLang(),
      getPrd2qaSession(),
      readPrd2qaNeedsAdmin(),
      headers(),
    ],
  );
  const next = sanitizePrd2qaNext(
    Array.isArray(params.next) ? params.next[0] : params.next,
  );
  if (session) redirect(next);

  const text = prd2qaText[lang];
  // Only the service name is read before login.
  const serviceName = pick(getBoardContent().content.project.name, lang);
  // A host that serves no admin app has no admin session to start from.
  const offerBootstrap =
    needsAdmin && !isNoAdminAppHost(requestHeaders.get("host"));

  return (
    <Prd2qaProvider lang={lang} user={null}>
      <div className="flex min-h-screen flex-col">
        <header className="border-b border-[#E3E1DA] bg-white">
          <div className="mx-auto flex max-w-[1360px] items-center gap-4 px-4 py-3 sm:px-6">
            <span className="text-[17px] font-bold">{serviceName}</span>
            <div className="ml-auto">
              <LangToggle />
            </div>
          </div>
        </header>
        <main className="flex flex-1 items-start justify-center px-4 pt-[12vh] pb-16">
          <section
            aria-labelledby="login-h"
            className="flex w-full max-w-sm flex-col gap-5 rounded-2xl border border-[#E3E1DA] bg-white p-6"
          >
            <h1 id="login-h" className="text-2xl font-bold">
              {text.login.title}
            </h1>
            <LoginForm next={next} />
            {offerBootstrap ? (
              <AdminBootstrap serviceName={serviceName} />
            ) : null}
          </section>
        </main>
      </div>
    </Prd2qaProvider>
  );
}
