"use client";

import axios from "axios";
import { useState } from "react";

import { usePrd2qa } from "@/features/prd2qa/components/Prd2qaProvider";
import { useBootstrapAdmin } from "@/features/prd2qa/hooks/usePrd2qaBoard";
import {
  HOST_ADMIN_LOGIN_HREF,
  PRD2QA_BASE_PATH,
} from "@/features/prd2qa/lib/routes";

const UNAUTHORIZED = 401;
const FORBIDDEN = 403;
const CONFLICT = 409;

export type AdminBootstrapProps = {
  /** The service name the board shows. */
  serviceName: string;
};

/**
 * Offered only while the board has no admin: the host app's super administrator
 * signed in to the admin app becomes its first admin. The board asks for no
 * password; without an admin session it opens the admin login, which brings
 * them back here.
 */
export function AdminBootstrap({ serviceName }: AdminBootstrapProps) {
  const { text } = usePrd2qa();
  const bootstrap = useBootstrapAdmin();
  const [error, setError] = useState<string | null>(null);
  const [taken, setTaken] = useState(false);

  const start = () => {
    setError(null);
    bootstrap.mutate(undefined, {
      onSuccess: () => window.location.assign(PRD2QA_BASE_PATH),
      onError: (failure) => {
        const status = axios.isAxiosError(failure)
          ? failure.response?.status
          : undefined;
        if (status === UNAUTHORIZED) {
          window.location.assign(HOST_ADMIN_LOGIN_HREF);
        } else if (status === FORBIDDEN) {
          setError(text.login.superAdminOnly(serviceName));
        } else if (status === CONFLICT) {
          setTaken(true);
        } else {
          setError(text.post.requestFailed);
        }
      },
    });
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-3 text-[13px] text-[#4D4B46]">
        <span aria-hidden className="h-px flex-1 bg-[#E3E1DA]" />
        {text.login.or}
        <span aria-hidden className="h-px flex-1 bg-[#E3E1DA]" />
      </div>
      {taken ? (
        <p role="status" className="text-[#2C2B28]">
          {text.login.adminExists}
        </p>
      ) : (
        <>
          {error ? (
            <p
              id="bootstrap-error"
              role="alert"
              className="text-[13px] text-[#9C1C22]"
            >
              {error}
            </p>
          ) : null}
          <button
            type="button"
            onClick={start}
            disabled={bootstrap.isPending}
            aria-describedby={error ? "bootstrap-error" : undefined}
            className="min-h-12 w-full rounded-lg border border-[#1C1B19] bg-white px-4 font-semibold text-[#1C1B19] disabled:opacity-60"
          >
            {text.login.startAsAdmin(serviceName)}
          </button>
        </>
      )}
    </div>
  );
}
