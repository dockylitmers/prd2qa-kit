"use client";

import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import axios from "axios";
import { useCallback } from "react";
import { toast } from "sonner";

import { prd2qaKeys } from "@/features/prd2qa/api/keys";
import { prd2qaApi, UploadFailedError } from "@/features/prd2qa/api/prd2qa.api";
import { usePrd2qa } from "@/features/prd2qa/components/Prd2qaProvider";
import { buildPrd2qaLoginHref } from "@/features/prd2qa/lib/routes";
import type {
  StoryDeleteCall,
  StorySaveCall,
} from "@/features/prd2qa/lib/stories";
import type {
  CreateCommentRequest,
  CreatePostRequest,
  InvitePersonRequest,
  PostListQuery,
  ReadNotificationsRequest,
  StoryOrderItem,
  StoryRecord,
  TcCheckRole,
  UpdatePersonRequest,
  UpdatePostRequest,
} from "@/features/prd2qa/types/api";
import type { ScreenStatus } from "@/features/prd2qa/types/content";
import type { Initial } from "@/features/prd2qa/types/view";

// Others change statuses and posts during a QA round: data older than this
// is fetched again when a screen opens.
const FRESH_MS = 30_000;
// The unread dot is checked this often; the app does not refetch on focus.
const UNREAD_POLL_MS = 60_000;
const NOTIFICATION_PAGE = 50;
// The API takes images and videos up to 50 MB.
const DEFAULT_MAX_UPLOAD_MB = 50;
const MB = 1024 * 1024;
// Errors are shown here in the board's language, not by the app-wide toast.
const INLINE_ERRORS = { errorShownInline: true } as const;

function fromServer<T>(initial: Initial<T>) {
  return initial
    ? { initialData: initial.data, initialDataUpdatedAt: initial.at }
    : {};
}

export class FileTooLargeError extends Error {
  constructor(readonly maxMb: number) {
    super(`File is larger than ${maxMb}MB`);
    this.name = "FileTooLargeError";
  }
}

/**
 * Shows a failed board call: an expired session goes to the board login,
 * anything else becomes a toast in the board's language.
 */
export function useBoardErrorHandler() {
  const { text } = usePrd2qa();
  return useCallback(
    (error: unknown, message?: string) => {
      if (axios.isAxiosError(error) && error.response?.status === 401) {
        const { pathname, search } = window.location;
        window.location.assign(buildPrd2qaLoginHref(`${pathname}${search}`));
        return;
      }
      if (error instanceof FileTooLargeError) {
        toast.error(text.post.fileTooLarge(error.maxMb));
        return;
      }
      if (error instanceof UploadFailedError && error.status === 413) {
        toast.error(text.post.fileTooLarge(DEFAULT_MAX_UPLOAD_MB));
        return;
      }
      toast.error(message ?? text.post.requestFailed);
    },
    [text],
  );
}

export function useScreenStatuses(
  initial?: Initial<Awaited<ReturnType<typeof prd2qaApi.screenStatuses>>>,
) {
  return useQuery({
    queryKey: prd2qaKeys.statuses,
    queryFn: prd2qaApi.screenStatuses,
    staleTime: FRESH_MS,
    ...fromServer(initial),
  });
}

export function useScreenHistory(screenId: string, isEnabled: boolean) {
  return useQuery({
    queryKey: prd2qaKeys.history(screenId),
    queryFn: () => prd2qaApi.screenHistory(screenId),
    enabled: isEnabled,
    staleTime: FRESH_MS,
  });
}

export function useTcChecks(
  screenId: string,
  initial?: Initial<Awaited<ReturnType<typeof prd2qaApi.tcChecks>>>,
) {
  return useQuery({
    queryKey: prd2qaKeys.tcChecks(screenId),
    queryFn: () => prd2qaApi.tcChecks(screenId),
    staleTime: FRESH_MS,
    ...fromServer(initial),
  });
}

export function usePosts(
  query: PostListQuery,
  initial?: Initial<Awaited<ReturnType<typeof prd2qaApi.posts>>>,
) {
  return useQuery({
    queryKey: prd2qaKeys.posts.list(query),
    queryFn: () => prd2qaApi.posts(query),
    staleTime: FRESH_MS,
    ...fromServer(initial),
  });
}

/** Every post, as the discussions page reads it: for `#` and its links. */
export function useAllPosts(isEnabled = true) {
  return useQuery({
    queryKey: prd2qaKeys.posts.list({}),
    queryFn: () => prd2qaApi.posts({}),
    enabled: isEnabled,
    staleTime: FRESH_MS,
  });
}

export function usePost(code: string, isEnabled: boolean) {
  return useQuery({
    queryKey: prd2qaKeys.posts.detail(code),
    queryFn: () => prd2qaApi.post(code),
    enabled: isEnabled,
    staleTime: FRESH_MS,
  });
}

/** Admins only: the API refuses anyone else. */
export function usePeople(
  initial?: Initial<Awaited<ReturnType<typeof prd2qaApi.people>>>,
  isEnabled = true,
) {
  return useQuery({
    queryKey: prd2qaKeys.people,
    queryFn: prd2qaApi.people,
    enabled: isEnabled,
    staleTime: FRESH_MS,
    ...fromServer(initial),
  });
}

/** Asked once a text box is used, then shared by every box on the page. */
export function useMentionable(isEnabled = true) {
  return useQuery({
    queryKey: prd2qaKeys.mentionable,
    queryFn: prd2qaApi.mentionable,
    enabled: isEnabled,
    staleTime: FRESH_MS,
  });
}

export function useUnreadCount() {
  return useQuery({
    queryKey: prd2qaKeys.notifications.unread,
    queryFn: prd2qaApi.unreadCount,
    refetchInterval: UNREAD_POLL_MS,
  });
}

/** Reads the unread count again now, e.g. when the notifications open. */
export function useRefreshUnreadCount() {
  const queryClient = useQueryClient();
  return useCallback(
    () =>
      queryClient.invalidateQueries({
        queryKey: prd2qaKeys.notifications.unread,
      }),
    [queryClient],
  );
}

/**
 * Fifty at a time, newest first; each next page starts below the last.
 * Read again whenever the page opens: new mentions arrive all the time.
 */
export function useNotifications() {
  return useInfiniteQuery({
    queryKey: prd2qaKeys.notifications.list,
    staleTime: 0,
    refetchOnMount: "always",
    queryFn: ({ pageParam }) =>
      prd2qaApi.notifications({
        limit: NOTIFICATION_PAGE,
        ...(pageParam ? { before: pageParam } : {}),
      }),
    initialPageParam: "",
    getNextPageParam: (page) =>
      page.length < NOTIFICATION_PAGE ? undefined : page.at(-1)?.id,
  });
}

export function useReadNotifications() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: ReadNotificationsRequest) =>
      prd2qaApi.readNotifications(payload),
    meta: INLINE_ERRORS,
    onSuccess: (count) => {
      queryClient.setQueryData(prd2qaKeys.notifications.unread, count);
      queryClient.invalidateQueries({
        queryKey: prd2qaKeys.notifications.list,
      });
    },
  });
}

/** Every area's story changes, laid over the content stories on the page. */
export function useStories(initial?: Initial<StoryRecord[]>) {
  return useQuery({
    queryKey: prd2qaKeys.stories,
    queryFn: prd2qaApi.stories,
    staleTime: FRESH_MS,
    ...fromServer(initial),
  });
}

/*
 * Story changes settle once the list is read again, so a form or a move
 * button stays busy until the board shows the result.
 */

export function useSaveStory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (call: StorySaveCall) =>
      call.kind === "update"
        ? prd2qaApi.updateStory(call.id, call.payload)
        : prd2qaApi.createStory(call.payload),
    meta: INLINE_ERRORS,
    // A failure too: the story may be gone or written by someone else, and
    // the next try must start from what the board has now.
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: prd2qaKeys.stories }),
  });
}

export function useDeleteStory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (call: StoryDeleteCall) => {
      if (call.kind === "delete") await prd2qaApi.deleteStory(call.id);
      else await prd2qaApi.createStory(call.payload);
    },
    meta: INLINE_ERRORS,
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: prd2qaKeys.stories }),
  });
}

export function useMoveStories() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ area, items }: { area: string; items: StoryOrderItem[] }) =>
      prd2qaApi.orderStories(area, items),
    meta: INLINE_ERRORS,
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: prd2qaKeys.stories }),
  });
}

export function useSetScreenStatus(screenId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: { status: ScreenStatus }) =>
      prd2qaApi.setScreenStatus(screenId, payload),
    meta: INLINE_ERRORS,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: prd2qaKeys.statuses });
      queryClient.invalidateQueries({
        queryKey: prd2qaKeys.history(screenId),
      });
    },
  });
}

export function useSetTcCheck(screenId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      tcId: string;
      role: TcCheckRole;
      result: "pass" | "fail" | "clear";
    }) =>
      prd2qaApi.setTcCheck(payload.tcId, {
        screenId,
        role: payload.role,
        result: payload.result,
      }),
    meta: INLINE_ERRORS,
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: prd2qaKeys.tcChecks(screenId),
      }),
  });
}

export function useCreatePost() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreatePostRequest) => prd2qaApi.createPost(payload),
    meta: INLINE_ERRORS,
    onSuccess: (_post, payload) => {
      queryClient.invalidateQueries({ queryKey: prd2qaKeys.posts.all });
      if (payload.screenId) {
        queryClient.invalidateQueries({
          queryKey: prd2qaKeys.tcChecks(payload.screenId),
        });
      }
    },
  });
}

export function useUpdatePost(code: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: UpdatePostRequest) =>
      prd2qaApi.updatePost(code, payload),
    meta: INLINE_ERRORS,
    onSuccess: (post) => {
      queryClient.setQueryData(prd2qaKeys.posts.detail(code), post);
      queryClient.invalidateQueries({ queryKey: prd2qaKeys.posts.all });
    },
  });
}

export function useAddComment(code: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateCommentRequest) =>
      prd2qaApi.addComment(code, payload),
    meta: INLINE_ERRORS,
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: prd2qaKeys.posts.all }),
  });
}

export function useDeleteComment(code: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (commentId: string) => prd2qaApi.deleteComment(code, commentId),
    meta: INLINE_ERRORS,
    onSuccess: (post) => {
      queryClient.setQueryData(prd2qaKeys.posts.detail(code), post);
      queryClient.invalidateQueries({ queryKey: prd2qaKeys.posts.all });
      // A mention in it no longer leads anywhere.
      queryClient.invalidateQueries({ queryKey: prd2qaKeys.notifications.all });
    },
  });
}

export function useUploadAttachment() {
  return useMutation({
    mutationFn: async (file: File) => {
      // Checked first: a pass is spent once the upload starts.
      if (file.size > DEFAULT_MAX_UPLOAD_MB * MB) {
        throw new FileTooLargeError(DEFAULT_MAX_UPLOAD_MB);
      }
      const ticket = await prd2qaApi.uploadTicket();
      if (ticket.maxBytes && file.size > ticket.maxBytes) {
        throw new FileTooLargeError(Math.floor(ticket.maxBytes / MB));
      }
      return prd2qaApi.upload(ticket, file);
    },
    meta: INLINE_ERRORS,
  });
}

export function useInvitePerson() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: InvitePersonRequest) =>
      prd2qaApi.invitePerson(payload),
    meta: INLINE_ERRORS,
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: prd2qaKeys.people }),
  });
}

export function useUpdatePerson() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...payload }: UpdatePersonRequest & { id: string }) =>
      prd2qaApi.updatePerson(id, payload),
    meta: INLINE_ERRORS,
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: prd2qaKeys.people }),
  });
}

/** Asked only when an admin opens it: the API records each look. */
export function useLoginCode() {
  return useMutation({
    mutationFn: (personId: string) => prd2qaApi.loginCode(personId),
    meta: INLINE_ERRORS,
  });
}

export function useRequestCode() {
  return useMutation({
    mutationFn: (email: string) => prd2qaApi.requestCode(email),
    meta: INLINE_ERRORS,
  });
}

export function useVerifyCode() {
  return useMutation({
    mutationFn: ({ email, code }: { email: string; code: string }) =>
      prd2qaApi.verifyCode(email, code),
    meta: INLINE_ERRORS,
  });
}

export function useBootstrapAdmin() {
  return useMutation({
    mutationFn: prd2qaApi.bootstrapAdmin,
    meta: INLINE_ERRORS,
  });
}

export function useLogout() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: prd2qaApi.logout,
    meta: INLINE_ERRORS,
    onSettled: () => queryClient.removeQueries({ queryKey: prd2qaKeys.all }),
  });
}
