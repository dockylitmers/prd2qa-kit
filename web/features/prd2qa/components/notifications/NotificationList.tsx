"use client";

import Link from "next/link";

import { usePrd2qa } from "@/features/prd2qa/components/Prd2qaProvider";
import { formatKst } from "@/features/prd2qa/lib/format";
import { prd2qaPaths } from "@/features/prd2qa/lib/routes";
import type { Prd2qaNotification } from "@/features/prd2qa/types/api";
import { cn } from "@/lib/utils";

export type NotificationListProps = {
  notifications: Prd2qaNotification[];
  /**
   * Whether anything is unread, older pages included; the rows shown
   * decide when it is not known.
   */
  hasUnread?: boolean;
  /** A row was opened: it is marked read on the way to the post. */
  onOpen: (notification: Prd2qaNotification) => void;
  onReadAll: () => void;
  isReadingAll?: boolean;
  hasMore?: boolean;
  onMore?: () => void;
  isLoadingMore?: boolean;
};

/**
 * Mentions of me, newest first. Unread rows have a tinted background; a
 * row goes to the post, or to the comment that mentioned.
 */
export function NotificationList({
  notifications,
  hasUnread: hasUnreadAnywhere,
  onOpen,
  onReadAll,
  isReadingAll = false,
  hasMore = false,
  onMore,
  isLoadingMore = false,
}: NotificationListProps) {
  const { text } = usePrd2qa();
  const hasUnread =
    hasUnreadAnywhere ?? notifications.some((item) => !item.readAt);

  return (
    <div className="mx-auto flex max-w-[860px] flex-col gap-4 px-4 pt-6 pb-14 sm:px-6">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-[26px] font-bold tracking-tight">
          {text.notifications}
        </h1>
        <button
          type="button"
          onClick={onReadAll}
          disabled={!hasUnread || isReadingAll}
          className="ml-auto min-h-10 rounded-lg border border-[#C9C5BC] bg-white px-3.5 py-1.5 hover:bg-[#FAF9F6] disabled:cursor-default disabled:opacity-50 disabled:hover:bg-white"
        >
          {text.notificationsPage.markAllRead}
        </button>
      </div>

      {notifications.length === 0 ? (
        <p className="rounded-xl border border-[#E3E1DA] bg-white px-4 py-5 text-[#4D4B46]">
          {text.notificationsPage.empty}
        </p>
      ) : (
        <ul className="overflow-hidden rounded-xl border border-[#E3E1DA] bg-white">
          {notifications.map((item, index) => {
            const isUnread = !item.readAt;
            return (
              <li
                key={item.id}
                className={cn(index > 0 && "border-t border-[#ECEAE4]")}
              >
                <Link
                  href={prd2qaPaths.post(item.postCode, item.commentId)}
                  onClick={() => onOpen(item)}
                  className={cn(
                    "flex gap-3 px-4 py-3.5 text-[#1C1B19] no-underline",
                    isUnread
                      ? "bg-[#EEF2FC] hover:bg-[#E3EAFA]"
                      : "hover:bg-[#FAF9F6]",
                  )}
                >
                  <span
                    aria-hidden
                    className={cn(
                      "mt-2 size-2 flex-none rounded-full",
                      isUnread ? "bg-[#2347B8]" : "bg-transparent",
                    )}
                  />
                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="flex flex-wrap items-baseline gap-x-2">
                      <span className="font-semibold">
                        {item.all
                          ? text.notificationsPage.mentionedAll(item.actor.name)
                          : text.notificationsPage.mentioned(item.actor.name)}
                      </span>
                      {isUnread ? (
                        <span className="sr-only">
                          {text.notificationsPage.unread}
                        </span>
                      ) : null}
                      <span className="text-[13px] text-[#6B6862]">
                        {formatKst(item.createdAt)}
                      </span>
                    </span>
                    <span className="flex min-w-0 gap-2">
                      <code className="flex-none font-mono text-[13px] font-medium">
                        {item.postCode}
                      </code>
                      <span className="min-w-0 truncate">{item.postTitle}</span>
                    </span>
                    {item.snippet ? (
                      <span className="line-clamp-2 text-[13px] break-words text-[#4D4B46]">
                        {item.snippet}
                      </span>
                    ) : null}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      {hasMore ? (
        <button
          type="button"
          onClick={onMore}
          disabled={isLoadingMore}
          className="mx-auto min-h-10 rounded-lg border border-[#C9C5BC] bg-white px-4 py-1.5 hover:bg-[#FAF9F6] disabled:opacity-60"
        >
          {text.notificationsPage.more}
        </button>
      ) : null}
    </div>
  );
}
