"use client";

import axios from "axios";
import { type FormEvent, useState } from "react";

import { usePrd2qa } from "@/features/prd2qa/components/Prd2qaProvider";
import {
  useRequestCode,
  useVerifyCode,
} from "@/features/prd2qa/hooks/usePrd2qaBoard";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CODE_LENGTH = 6;
const TOO_MANY = 429;

export type LoginFormProps = {
  /** A board page to open after login (already checked). */
  next: string;
};

/** Email, then the 6-digit code the invitation address receives. */
export function LoginForm({ next }: LoginFormProps) {
  const { text } = usePrd2qa();
  const requestCode = useRequestCode();
  const verifyCode = useVerifyCode();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const sendCode = (address: string) => {
    setError(null);
    requestCode.mutate(address, {
      onSuccess: () => setSentTo(address),
      onError: () => setError(text.post.requestFailed),
    });
  };

  const handleEmail = (event: FormEvent) => {
    event.preventDefault();
    const address = email.trim().toLowerCase();
    if (!EMAIL.test(address)) {
      setError(text.login.invalidEmail);
      return;
    }
    sendCode(address);
  };

  const handleCode = (event: FormEvent) => {
    event.preventDefault();
    if (!sentTo) return;
    setError(null);
    verifyCode.mutate(
      { email: sentTo, code },
      {
        onSuccess: () => window.location.assign(next),
        onError: (failure) => {
          const status = axios.isAxiosError(failure)
            ? failure.response?.status
            : undefined;
          // The API answers every failed sign-in alike, locked codes included.
          if (status === TOO_MANY) {
            setError(text.login.tooMany);
          } else if (status && status < 500) {
            setError(text.login.invalidCode);
          } else {
            setError(text.post.requestFailed);
          }
        },
      },
    );
  };

  const input =
    "min-h-12 w-full rounded-lg border border-[#C9C5BC] bg-white px-3 text-base aria-invalid:border-[#B4232A]";
  const primary =
    "min-h-12 w-full rounded-lg bg-[#1C1B19] px-4 font-semibold text-white disabled:opacity-60";
  const errorLine = error ? (
    <p id="login-error" role="alert" className="text-[13px] text-[#9C1C22]">
      {error}
    </p>
  ) : null;

  if (!sentTo) {
    return (
      <form onSubmit={handleEmail} noValidate className="flex flex-col gap-3">
        <label className="flex flex-col gap-1.5 font-semibold">
          {text.login.email}
          <input
            type="email"
            name="email"
            autoComplete="email"
            inputMode="email"
            value={email}
            aria-invalid={Boolean(error) || undefined}
            aria-describedby={error ? "login-error" : undefined}
            onChange={(event) => setEmail(event.target.value)}
            className={`${input} font-normal`}
          />
        </label>
        {errorLine}
        <button
          type="submit"
          disabled={requestCode.isPending}
          className={primary}
        >
          {text.login.getCode}
        </button>
      </form>
    );
  }

  return (
    <form onSubmit={handleCode} className="flex flex-col gap-3">
      <p role="status" className="text-[#2C2B28]">
        {text.login.codeSent(sentTo)}
      </p>
      <label className="flex flex-col gap-1.5 font-semibold">
        {text.login.code}
        <input
          type="text"
          name="code"
          autoComplete="one-time-code"
          inputMode="numeric"
          pattern="[0-9]*"
          maxLength={CODE_LENGTH}
          value={code}
          aria-invalid={Boolean(error) || undefined}
          aria-describedby={error ? "login-error" : undefined}
          onChange={(event) =>
            setCode(event.target.value.replace(/\D/g, "").slice(0, CODE_LENGTH))
          }
          className={`${input} font-mono tracking-[0.4em]`}
        />
      </label>
      {errorLine}
      <button
        type="submit"
        disabled={verifyCode.isPending || code.length !== CODE_LENGTH}
        className={primary}
      >
        {text.login.submit}
      </button>
      <div className="flex flex-wrap justify-between gap-2 text-[13px]">
        <button
          type="button"
          onClick={() => sendCode(sentTo)}
          disabled={requestCode.isPending}
          className="min-h-10 px-1 text-[#2347B8] underline-offset-2 hover:underline"
        >
          {text.login.resend}
        </button>
        <button
          type="button"
          onClick={() => {
            setSentTo(null);
            setCode("");
            setError(null);
          }}
          className="min-h-10 px-1 text-[#4D4B46] underline-offset-2 hover:underline"
        >
          {text.login.changeEmail}
        </button>
      </div>
    </form>
  );
}
