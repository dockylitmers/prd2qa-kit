"use client";

import { Check, CircleCheck, CircleX, SquarePen, Undo2 } from "lucide-react";

import {
  useBoardUser,
  usePrd2qa,
} from "@/features/prd2qa/components/Prd2qaProvider";
import { formatStamp } from "@/features/prd2qa/lib/format";
import {
  seesCheckSources,
  tcRolesFor,
} from "@/features/prd2qa/lib/permissions";
import type { TcCheck, TcCheckRole } from "@/features/prd2qa/types/api";
import type { TcModel } from "@/features/prd2qa/types/view";

const COLUMN_WIDTHS = [
  "w-[132px]",
  "",
  "w-[112px]",
  "w-[250px]",
  "w-[300px]",
  "w-[60px]",
];
const CELL = "px-3 py-3 align-middle first:pl-4 last:pr-4";

export type TcTableProps = {
  /** Names the table for screen readers (the topic it sits under). */
  label: string;
  tcs: TcModel[];
  checks: TcCheck[];
  isBusy?: boolean;
  onMark: (
    tc: TcModel,
    role: TcCheckRole,
    result: "pass" | "fail" | "clear",
  ) => void;
  /** Opens the screen's post form with this TC picked. */
  onDiscuss: (tc: TcModel) => void;
};

/**
 * Each TC with the developer's and the client's check, who and when. A
 * developer's check made on GitHub before the board (from the content)
 * shows until the board has one of its own, and so does a TC still in
 * development; only the team sees their GitHub source.
 */
export function TcTable({
  label,
  tcs,
  checks,
  isBusy = false,
  onMark,
  onDiscuss,
}: TcTableProps) {
  const { text } = usePrd2qa();
  const user = useBoardUser();
  const roles = tcRolesFor(user);
  const showsSource = seesCheckSources(user);

  const markButtons = (tc: TcModel, role: TcCheckRole) => (
    <div className="flex flex-wrap gap-1.5">
      <button
        type="button"
        disabled={isBusy}
        aria-label={`${tc.id} ${text.detail.pass}`}
        onClick={() => onMark(tc, role, "pass")}
        className="min-h-10 rounded-lg bg-[#1C1B19] px-3.5 py-1.5 font-semibold text-white disabled:opacity-60"
      >
        {text.detail.pass}
      </button>
      <button
        type="button"
        disabled={isBusy}
        aria-label={`${tc.id} ${text.detail.fail}`}
        onClick={() => onMark(tc, role, "fail")}
        className="min-h-10 rounded-lg border border-[#C9C5BC] bg-white px-3 py-1.5 text-[#9C1C22] disabled:opacity-60"
      >
        {text.detail.fail}
      </button>
    </div>
  );

  const cell = (tc: TcModel, role: TcCheckRole) => {
    const check = checks.find((c) => c.tcId === tc.id && c.role === role);
    const canMark = roles.includes(role);

    if (!check && role === "dev" && tc.contentDev) {
      return (
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="inline-flex items-center gap-1.5 font-medium whitespace-nowrap text-[#155F35]">
            <Check aria-hidden className="size-4 text-[#4D4B46]" />
            <span className="sr-only">{text.detail.pass}</span>
            {formatStamp(tc.contentDev.by, tc.contentDev.at)}
          </span>
          {showsSource ? (
            <span className="text-[12px] whitespace-nowrap text-[#6B6862]">
              {text.detail.githubSource(tc.contentDev.src)}
            </span>
          ) : null}
          {canMark ? (
            <button
              type="button"
              disabled={isBusy}
              aria-label={`${tc.id} ${text.detail.fail}`}
              onClick={() => onMark(tc, role, "fail")}
              className="min-h-8 rounded-md border border-[#C9C5BC] bg-white px-2 text-[12.5px] text-[#9C1C22] disabled:opacity-60"
            >
              {text.detail.fail}
            </button>
          ) : null}
        </div>
      );
    }

    if (!check && role === "dev" && tc.contentWip) {
      return (
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
          <span className="rounded-full bg-[#FBEBD3] px-2 py-0.5 text-[12px] font-semibold whitespace-nowrap text-[#7A4100]">
            {text.detail.inDevelopment}
          </span>
          {showsSource ? (
            <span className="text-[12px] whitespace-nowrap text-[#6B6862]">
              {text.detail.githubSource(tc.contentWip.src)}
            </span>
          ) : null}
          {canMark ? markButtons(tc, role) : null}
        </div>
      );
    }

    if (check) {
      const stamp = formatStamp(check.by.name, check.at);
      return (
        <div className="flex items-center gap-1">
          {check.result === "pass" ? (
            <span className="inline-flex items-center gap-1.5 font-medium whitespace-nowrap text-[#155F35]">
              {role === "client" ? (
                <CircleCheck
                  aria-hidden
                  className="size-[18px] fill-[#1B7F45] text-white"
                />
              ) : (
                <Check aria-hidden className="size-4 text-[#4D4B46]" />
              )}
              <span className="sr-only">{text.detail.pass}</span>
              {stamp}
            </span>
          ) : (
            <span className="inline-flex flex-wrap items-center gap-1.5 font-medium whitespace-nowrap text-[#9C1C22]">
              <CircleX
                aria-hidden
                className="size-[18px] fill-[#B4232A] text-white"
              />
              <span className="sr-only">{text.detail.fail}</span>
              {stamp}
              {check.postCode ? (
                <span className="rounded bg-[#FBE9E9] px-1.5 font-mono text-[12.5px]">
                  {check.postCode}
                </span>
              ) : null}
            </span>
          )}
          {canMark ? (
            <button
              type="button"
              aria-label={`${tc.id} ${text.detail.undo}`}
              disabled={isBusy}
              onClick={() => onMark(tc, role, "clear")}
              className="inline-flex size-8 flex-none items-center justify-center rounded-md text-[#4D4B46] hover:bg-[#EFEDE7]"
            >
              <Undo2 aria-hidden className="size-4" />
            </button>
          ) : null}
        </div>
      );
    }

    if (!canMark) {
      return <span className="text-[#6B6862]">{text.detail.notYet}</span>;
    }
    return markButtons(tc, role);
  };

  if (tcs.length === 0) return null;

  return (
    <div className="relative overflow-x-auto rounded-[10px] border border-[#E3E1DA] bg-white">
      <table
        aria-label={label}
        className="w-full min-w-[1240px] table-fixed border-collapse"
      >
        <colgroup>
          {COLUMN_WIDTHS.map((width, index) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: fixed columns
            <col key={index} className={width} />
          ))}
        </colgroup>
        <thead>
          <tr className="bg-[#F7F6F2] text-left text-[13px] text-[#4D4B46]">
            {text.detail.tcHead.map((head) => (
              <th
                key={head}
                scope="col"
                className={`${CELL} py-2.5 font-semibold`}
              >
                {head}
              </th>
            ))}
            <th scope="col" className={`${CELL} py-2.5`}>
              <span className="sr-only">{text.discussions}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {tcs.map((tc) => (
            <tr key={tc.id} className="border-t border-[#ECEAE4]">
              <th scope="row" className={`${CELL} text-left font-normal`}>
                <span className="flex flex-col gap-1">
                  <code className="font-mono text-[13px] font-medium">
                    {tc.id}
                  </code>
                  {tc.isAdded ? (
                    <span className="w-fit rounded bg-[#FBF0DC] px-1.5 text-[11.5px] text-[#5B3A00]">
                      {text.detail.added}
                    </span>
                  ) : null}
                </span>
              </th>
              <td className={CELL}>
                <span className="flex flex-col gap-0.5">
                  <span className="text-[#4D4B46]">{tc.situation}</span>
                  <span>
                    {tc.action} →{" "}
                    <strong className="font-semibold">{tc.result}</strong>
                  </span>
                </span>
              </td>
              <td className={CELL}>
                <code className="font-mono text-[12.5px] text-[#4D4B46]">
                  {tc.ref}
                </code>
              </td>
              <td className={CELL}>{cell(tc, "dev")}</td>
              <td className={CELL}>{cell(tc, "client")}</td>
              <td className={`${CELL} text-right`}>
                <button
                  type="button"
                  aria-label={`${tc.id} ${text.detail.discussTc}`}
                  title={text.detail.discussTc}
                  onClick={() => onDiscuss(tc)}
                  className="inline-flex size-10 items-center justify-center rounded-lg text-[#3A3935] hover:bg-[#EFEDE7]"
                >
                  <SquarePen aria-hidden className="size-[18px]" />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
