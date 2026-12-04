"use client";

import { Loader2 } from "lucide-react";
import { useEffect } from "react";
import { NotificationList } from "@/features/prd2qa/components/notifications/NotificationList";
import { usePrd2qa } from "@/features/prd2qa/components/Prd2qaProvider";
import {
  useBoardErrorHandler,
  useNotifications,
  useReadNotifications,
  useRefreshUnreadCount,
  useUnreadCount,
} from "@/features/prd2qa/hooks/usePrd2qaBoard";

/** The notifications page: reads the unread count again as it opens. */
export function NotificationsView() {
  const { text } = usePrd2qa();
  const notifications = useNotifications();
  const unread = useUnreadCount();
  const read = useReadNotifications();
  const refreshUnread = useRefreshUnreadCount();
  const handleError = useBoardErrorHandler();

  useEffect(() => {
    refreshUnread();
  }, [refreshUnread]);

  if (notifications.isPending) {
    return (
      <div className="flex justify-center py-10">
        <Loader2 aria-hidden className="size-5 animate-spin text-[#4D4B46]" />
      </div>
    );
  }
  if (!notifications.data) {
    return (
      <p className="mx-auto max-w-[860px] px-4 pt-6 text-[#9C1C22] sm:px-6">
        {text.post.requestFailed}
      </p>
    );
  }

  return (
    <NotificationList
      notifications={notifications.data.pages.flat()}
      hasUnread={unread.data === undefined ? undefined : unread.data > 0}
      onOpen={(item) => {
        if (item.readAt) return;
        read.mutate(
          { ids: [item.id] },
          { onError: (error) => handleError(error) },
        );
      }}
      onReadAll={() =>
        read.mutate({ all: true }, { onError: (error) => handleError(error) })
      }
      isReadingAll={read.isPending}
      hasMore={notifications.hasNextPage}
      onMore={() => notifications.fetchNextPage()}
      isLoadingMore={notifications.isFetchingNextPage}
    />
  );
}
