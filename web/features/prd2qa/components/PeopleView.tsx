"use client";

import { type FormEvent, useState } from "react";
import { toast } from "sonner";

import { BoardDropdown } from "@/features/prd2qa/components/BoardDropdown";
import {
  useBoardUser,
  usePrd2qa,
} from "@/features/prd2qa/components/Prd2qaProvider";
import {
  useBoardErrorHandler,
  useInvitePerson,
  useLoginCode,
  usePeople,
  useUpdatePerson,
} from "@/features/prd2qa/hooks/usePrd2qaBoard";
import { formatKst } from "@/features/prd2qa/lib/format";
import type {
  Prd2qaLoginCode,
  Prd2qaPerson,
  Prd2qaRole,
} from "@/features/prd2qa/types/api";
import type { Initial } from "@/features/prd2qa/types/view";
import { cn } from "@/lib/utils";

const ROLES: Prd2qaRole[] = ["client", "dev", "admin"];
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const FIELD =
  "min-h-10 rounded-lg border border-[#C9C5BC] bg-white px-2.5 font-normal";

export type PeopleViewProps = {
  initialPeople?: Initial<Prd2qaPerson[]>;
};

/** Board accounts: invite by email, set the role, switch an account off. */
export function PeopleView({ initialPeople }: PeopleViewProps) {
  const { text } = usePrd2qa();
  const me = useBoardUser();
  const people = usePeople(initialPeople);
  const invite = useInvitePerson();
  const update = useUpdatePerson();
  const loginCode = useLoginCode();
  const handleError = useBoardErrorHandler();
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [role, setRole] = useState<Prd2qaRole>("client");
  const [codes, setCodes] = useState<Record<string, Prd2qaLoginCode>>({});

  const handleInvite = (event: FormEvent) => {
    event.preventDefault();
    const address = email.trim().toLowerCase();
    if (!EMAIL.test(address) || !name.trim()) {
      toast.error(text.login.invalidEmail);
      return;
    }
    invite.mutate(
      { email: address, name: name.trim(), role },
      {
        onSuccess: (invited) => {
          setEmail("");
          setName("");
          if (invited.inviteMail === "sent")
            toast.success(text.peoplePage.invited);
          else toast.warning(text.peoplePage.invitedNoMail);
        },
        onError: (error) => handleError(error),
      },
    );
  };

  const handleCode = (person: Prd2qaPerson) => {
    loginCode.mutate(person.id, {
      onSuccess: (code) =>
        setCodes((current) => ({ ...current, [person.id]: code })),
      onError: (error) => handleError(error),
    });
  };

  const head = [
    text.peoplePage.name,
    text.peoplePage.email,
    text.peoplePage.role,
    text.peoplePage.state,
    text.peoplePage.lastLogin,
    text.peoplePage.loginCode,
  ];

  return (
    <div className="mx-auto flex max-w-[1360px] flex-col gap-[18px] px-4 pt-6 pb-14 sm:px-6">
      <h1 className="text-[26px] font-bold tracking-tight">{text.people}</h1>

      <form
        onSubmit={handleInvite}
        aria-label={text.peoplePage.invite}
        className="flex flex-wrap items-end gap-3 rounded-xl border border-[#E3E1DA] bg-white p-4"
      >
        <label className="flex min-w-[220px] flex-[2_1_220px] flex-col gap-1 font-semibold">
          {text.peoplePage.email}
          <input
            type="email"
            autoComplete="off"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className={FIELD}
          />
        </label>
        <label className="flex min-w-[160px] flex-[1_1_160px] flex-col gap-1 font-semibold">
          {text.peoplePage.name}
          <input
            type="text"
            autoComplete="off"
            value={name}
            onChange={(event) => setName(event.target.value)}
            className={FIELD}
          />
        </label>
        <BoardDropdown
          label={text.peoplePage.role}
          value={role}
          onChange={setRole}
          options={ROLES.map((value) => ({
            value,
            label: text.peoplePage.roles[value],
          }))}
        />
        <button
          type="submit"
          disabled={invite.isPending}
          className="min-h-10 rounded-lg bg-[#1C1B19] px-4 font-semibold text-white disabled:opacity-60"
        >
          {text.peoplePage.invite}
        </button>
      </form>

      <div className="relative overflow-x-auto rounded-xl border border-[#E3E1DA] bg-white">
        <table className="w-full min-w-[900px] border-collapse text-left">
          <thead>
            <tr className="bg-[#F7F6F2] text-[13px] text-[#4D4B46]">
              {head.map((label) => (
                <th
                  key={label}
                  scope="col"
                  className="px-4 py-2.5 font-semibold"
                >
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {(people.data ?? []).map((person) => {
              const code = codes[person.id];
              const isMe = person.id === me.id;
              return (
                <tr
                  key={person.id}
                  className={cn(
                    "border-t border-[#ECEAE4]",
                    !person.active && "text-[#6B6862]",
                  )}
                >
                  <th scope="row" className="px-4 py-3 font-semibold">
                    {person.name}
                  </th>
                  <td className="px-4 py-3">{person.email}</td>
                  <td className="px-4 py-3">
                    <BoardDropdown
                      label={text.peoplePage.role}
                      buttonLabel={`${person.name} ${text.peoplePage.role}: ${text.peoplePage.roles[person.role]}`}
                      value={person.role}
                      disabled={isMe || update.isPending}
                      onChange={(next) =>
                        update.mutate(
                          { id: person.id, role: next },
                          { onError: (error) => handleError(error) },
                        )
                      }
                      options={ROLES.map((value) => ({
                        value,
                        label: text.peoplePage.roles[value],
                      }))}
                    />
                  </td>
                  <td className="px-4 py-3">
                    <span className="inline-flex flex-wrap items-center gap-2">
                      <span
                        className={cn(
                          "rounded-full px-2.5 py-0.5 text-[12.5px] font-semibold",
                          person.active
                            ? "bg-[#E3F2E8] text-[#155F35]"
                            : "bg-[#EFEDE7] text-[#4D4B46]",
                        )}
                      >
                        {person.active
                          ? text.peoplePage.active
                          : text.peoplePage.inactive}
                      </span>
                      {isMe ? null : (
                        <button
                          type="button"
                          disabled={update.isPending}
                          onClick={() =>
                            update.mutate(
                              { id: person.id, active: !person.active },
                              { onError: (error) => handleError(error) },
                            )
                          }
                          className="min-h-9 rounded-md border border-[#C9C5BC] bg-white px-2.5 text-[13px] hover:bg-[#FAF9F6]"
                        >
                          {person.active
                            ? text.peoplePage.deactivate
                            : text.peoplePage.activate}
                        </button>
                      )}
                    </span>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    {person.lastLoginAt
                      ? formatKst(person.lastLoginAt)
                      : text.peoplePage.never}
                  </td>
                  <td className="px-4 py-3">
                    {code ? (
                      <span className="inline-flex flex-wrap items-baseline gap-2">
                        <code className="font-mono text-base font-semibold tracking-[0.2em]">
                          {code.code}
                        </code>
                        <span className="text-[13px] text-[#4D4B46]">
                          {text.peoplePage.codeUntil(formatKst(code.expiresAt))}
                        </span>
                      </span>
                    ) : person.pendingCode ? (
                      <span className="inline-flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={loginCode.isPending}
                          onClick={() => handleCode(person)}
                          className="min-h-9 rounded-md border border-[#C9C5BC] bg-white px-2.5 text-[13px] hover:bg-[#FAF9F6]"
                        >
                          {text.peoplePage.showCode}
                        </button>
                        {person.pendingCode.mailStatus === "sent" ? null : (
                          <span className="rounded-full bg-[#FBEBD3] px-2 py-0.5 text-[12px] font-semibold text-[#7A4100]">
                            {text.peoplePage.mailFailed}
                          </span>
                        )}
                      </span>
                    ) : (
                      <span className="text-[#6B6862]">—</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
