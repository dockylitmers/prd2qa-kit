"use client";

import { useState } from "react";

import { BoardDropdown } from "@/features/prd2qa/components/BoardDropdown";
import {
  useBoardUser,
  usePrd2qa,
} from "@/features/prd2qa/components/Prd2qaProvider";
import { StatusIcon } from "@/features/prd2qa/components/StatusIcon";
import {
  useBoardErrorHandler,
  useScreenHistory,
  useSetScreenStatus,
} from "@/features/prd2qa/hooks/usePrd2qaBoard";
import { formatStamp } from "@/features/prd2qa/lib/format";
import { canChangeScreenStatus } from "@/features/prd2qa/lib/permissions";
import {
  SCREEN_STATUSES,
  type ScreenStatus,
} from "@/features/prd2qa/types/content";

const RECENT_LIMIT = 3;

export type StatusMenuProps = {
  screenId: string;
  status: ScreenStatus;
  /** Every TC passed by the client and no open bug: Accepted can be chosen. */
  canAccept: boolean;
};

/** The screen's one status button; its menu also shows who changed it last. */
export function StatusMenu({ screenId, status, canAccept }: StatusMenuProps) {
  const { text } = usePrd2qa();
  const user = useBoardUser();
  const [isOpen, setIsOpen] = useState(false);
  const history = useScreenHistory(screenId, isOpen);
  const setStatus = useSetScreenStatus(screenId);
  const handleError = useBoardErrorHandler();
  const canEdit = canChangeScreenStatus(user);

  const handlePick = (next: ScreenStatus) => {
    if (next === status) return;
    setStatus.mutate(
      { status: next },
      { onError: (error) => handleError(error, text.detail.statusFailed) },
    );
  };

  const recent = (history.data ?? []).slice(0, RECENT_LIMIT);

  return (
    <BoardDropdown
      label={text.post.changeStatus}
      value={status}
      onChange={handlePick}
      onOpenChange={setIsOpen}
      align="end"
      buttonIcon={<StatusIcon status={status} />}
      disabled={setStatus.isPending}
      options={SCREEN_STATUSES.map((option) => ({
        value: option,
        label: text.status[option],
        icon: <StatusIcon status={option} />,
        disabled:
          option !== status && (!canEdit || (option === "done" && !canAccept)),
      }))}
      footer={
        <div className="mx-3 mt-1 mb-2.5 flex flex-col gap-1 border-t border-[#ECEAE4] pt-2 text-[12.5px] text-[#4D4B46]">
          <span className="font-semibold">{text.detail.recent}</span>
          {recent.length === 0 ? (
            <span>
              {history.isPending && isOpen ? "…" : text.detail.noChange}
            </span>
          ) : (
            <ul className="flex flex-col gap-0.5">
              {recent.map((change) => (
                <li key={`${change.to}-${change.at}`}>
                  {text.status[change.to]} ·{" "}
                  {formatStamp(change.by.name, change.at)}
                </li>
              ))}
            </ul>
          )}
          {canAccept ? null : <span>{text.detail.doneRule}</span>}
        </div>
      }
    />
  );
}
