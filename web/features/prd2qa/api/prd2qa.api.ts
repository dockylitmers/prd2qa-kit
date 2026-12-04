import axios from "axios";

import { PRD2QA_API_PATH } from "@/features/prd2qa/lib/routes";
import type {
  Attachment,
  CodeRequested,
  CreateCommentRequest,
  CreatePostRequest,
  CreateStoryRequest,
  InvitedPerson,
  InvitePersonRequest,
  MentionablePerson,
  NotificationsQuery,
  PostComment,
  PostDetail,
  PostListQuery,
  PostSummary,
  Prd2qaLoginCode,
  Prd2qaNotification,
  Prd2qaPerson,
  Prd2qaUser,
  ReadNotificationsRequest,
  ScreenStatusChange,
  ScreenStatusRecord,
  StoryFields,
  StoryOrderItem,
  StoryRecord,
  TcCheck,
  TcCheckRole,
  UpdatePersonRequest,
  UpdatePostRequest,
} from "@/features/prd2qa/types/api";
import type { ScreenStatus } from "@/features/prd2qa/types/content";
import type { ApiResponse } from "@/features/prd2qa/host";

const UPLOAD_TIMEOUT_MS = 10 * 60 * 1000;

/**
 * Board calls go to the same-origin route handlers, which add the session
 * token from the httpOnly cookie. Not the app's client: its 401 handling
 * refreshes the app session, retries once and opens the app's login, while
 * a board 401 is the board's own (a wrong code is one try, an ended session
 * goes to the board login).
 */
export const boardApi = axios.create({
  baseURL: PRD2QA_API_PATH,
  headers: { "Content-Type": "application/json" },
  timeout: 10_000,
});

/** A direct upload the API refused, with its status. */
export class UploadFailedError extends Error {
  constructor(readonly status: number) {
    super(`Upload failed with ${status}`);
    this.name = "UploadFailedError";
  }
}

export type UploadTicket = {
  token: string;
  uploadUrl: string;
  expiresAt?: string;
  /** The largest file the API takes, when it says. */
  maxBytes?: number;
};

const path = (...segments: string[]) =>
  `/${segments.map(encodeURIComponent).join("/")}`;

const BUG_FIELDS = ["steps", "expected", "actual"] as const;

/**
 * Leaves out a device not picked, empty bug fields and an empty mention
 * list, so a post goes through an API that does not know them yet.
 */
function withoutEmptyFields({
  device,
  steps,
  expected,
  actual,
  mentions,
  ...rest
}: CreatePostRequest): CreatePostRequest {
  const request: CreatePostRequest = device ? { ...rest, device } : rest;
  if (mentions?.length) request.mentions = mentions;
  const fields = { steps, expected, actual };
  for (const key of BUG_FIELDS) {
    const value = fields[key]?.trim();
    if (value) request[key] = value;
  }
  return request;
}

export const prd2qaApi = {
  requestCode: async (email: string) => {
    const response = await boardApi.post<ApiResponse<CodeRequested>>(
      path("auth", "code"),
      { email },
    );
    return response.data.data;
  },

  verifyCode: async (email: string, verificationCode: string) => {
    const response = await boardApi.post<ApiResponse<{ user: Prd2qaUser }>>(
      path("auth", "verify"),
      { email, verificationCode },
    );
    return response.data.data.user;
  },

  logout: async () => {
    await boardApi.post(path("auth", "logout"));
  },

  /**
   * Starts a board with no admin as the signed-in host app super
   * administrator. A lapsed admin session is not refreshed: it goes to the
   * admin login instead.
   */
  bootstrapAdmin: async () => {
    const response = await boardApi.post<ApiResponse<{ user: Prd2qaUser }>>(
      path("bootstrap"),
    );
    return response.data.data.user;
  },

  screenStatuses: async () => {
    const response = await boardApi.get<ApiResponse<ScreenStatusRecord[]>>(
      path("screens", "status"),
    );
    return response.data.data;
  },

  screenHistory: async (screenId: string) => {
    const response = await boardApi.get<ApiResponse<ScreenStatusChange[]>>(
      path("screens", screenId, "history"),
    );
    return response.data.data;
  },

  /** The web server adds the screen's TC ids from the content. */
  setScreenStatus: async (
    screenId: string,
    payload: { status: ScreenStatus },
  ) => {
    const response = await boardApi.put<ApiResponse<ScreenStatusRecord>>(
      path("screens", screenId, "status"),
      payload,
    );
    return response.data.data;
  },

  tcChecks: async (screenId: string) => {
    const response = await boardApi.get<ApiResponse<TcCheck[]>>(
      path("tc-checks"),
      {
        params: { screenId },
      },
    );
    return response.data.data;
  },

  setTcCheck: async (
    tcId: string,
    payload: {
      screenId: string;
      role: TcCheckRole;
      result: "pass" | "fail" | "clear";
    },
  ) => {
    const response = await boardApi.put<ApiResponse<TcCheck>>(
      path("tc-checks", tcId),
      payload,
    );
    return response.data.data;
  },

  posts: async (query: PostListQuery = {}) => {
    const response = await boardApi.get<ApiResponse<PostSummary[]>>(
      path("posts"),
      {
        params: query,
      },
    );
    return response.data.data;
  },

  post: async (code: string) => {
    const response = await boardApi.get<ApiResponse<PostDetail>>(
      path("posts", code),
    );
    return response.data.data;
  },

  createPost: async (payload: CreatePostRequest) => {
    const response = await boardApi.post<ApiResponse<PostSummary>>(
      path("posts"),
      withoutEmptyFields(payload),
    );
    return response.data.data;
  },

  updatePost: async (code: string, payload: UpdatePostRequest) => {
    const response = await boardApi.patch<ApiResponse<PostDetail>>(
      path("posts", code),
      payload,
    );
    return response.data.data;
  },

  addComment: async (
    code: string,
    { mentions, ...payload }: CreateCommentRequest,
  ) => {
    const response = await boardApi.post<ApiResponse<PostComment>>(
      path("posts", code, "comments"),
      mentions?.length ? { ...payload, mentions } : payload,
    );
    return response.data.data;
  },

  /** Deletes a comment for good (its author or an admin); returns the post. */
  deleteComment: async (code: string, commentId: string) => {
    const response = await boardApi.delete<ApiResponse<PostDetail>>(
      path("posts", code, "comments", commentId),
    );
    return response.data.data;
  },

  /** Active board users, for `@` in posts and comments. */
  mentionable: async () => {
    const response = await boardApi.get<ApiResponse<MentionablePerson[]>>(
      path("people", "mentionable"),
    );
    return response.data.data;
  },

  /** Mine only, newest first; `before` is the last ID of the page above. */
  notifications: async (query: NotificationsQuery = {}) => {
    const response = await boardApi.get<ApiResponse<Prd2qaNotification[]>>(
      path("notifications"),
      { params: query },
    );
    return response.data.data;
  },

  unreadCount: async () => {
    const response = await boardApi.get<ApiResponse<{ count: number }>>(
      path("notifications", "unread-count"),
    );
    return response.data.data.count;
  },

  /** Answers what is left unread. */
  readNotifications: async (payload: ReadNotificationsRequest) => {
    const response = await boardApi.post<ApiResponse<{ count: number }>>(
      path("notifications", "read"),
      payload,
    );
    return response.data.data.count;
  },

  uploadTicket: async () => {
    const response = await boardApi.post<ApiResponse<UploadTicket>>(
      path("attachments", "upload-token"),
    );
    return response.data.data;
  },

  /**
   * Sends the file straight to the API with the one-time upload token, so a
   * large video never passes through a web function. The token lives only
   * in this call. A plain fetch, so the browser writes the multipart body
   * and its boundary itself.
   */
  upload: async (ticket: UploadTicket, file: File) => {
    const form = new FormData();
    form.append("file", file);
    const response = await fetch(ticket.uploadUrl, {
      method: "POST",
      headers: { Authorization: `Upload ${ticket.token}` },
      body: form,
      credentials: "omit",
      signal: AbortSignal.timeout(UPLOAD_TIMEOUT_MS),
    });
    if (!response.ok) throw new UploadFailedError(response.status);
    const json = (await response.json()) as ApiResponse<Attachment>;
    return json.data;
  },

  people: async () => {
    const response = await boardApi.get<ApiResponse<Prd2qaPerson[]>>(
      path("people"),
    );
    return response.data.data;
  },

  invitePerson: async (payload: InvitePersonRequest) => {
    const response = await boardApi.post<ApiResponse<InvitedPerson>>(
      path("people"),
      payload,
    );
    return response.data.data;
  },

  updatePerson: async (id: string, payload: UpdatePersonRequest) => {
    const response = await boardApi.patch<ApiResponse<Prd2qaPerson>>(
      path("people", id),
      payload,
    );
    return response.data.data;
  },

  /** Every area's story changes; the page lays them over the content. */
  stories: async () => {
    const response = await boardApi.get<ApiResponse<StoryRecord[]>>(
      path("stories"),
    );
    return response.data.data;
  },

  createStory: async (payload: CreateStoryRequest) => {
    const response = await boardApi.post<ApiResponse<StoryRecord>>(
      path("stories"),
      payload,
    );
    return response.data.data;
  },

  updateStory: async (id: string, payload: Partial<StoryFields>) => {
    const response = await boardApi.patch<ApiResponse<StoryRecord>>(
      path("stories", id),
      payload,
    );
    return response.data.data;
  },

  deleteStory: async (id: string) => {
    await boardApi.delete(path("stories", id));
  },

  orderStories: async (area: string, items: StoryOrderItem[]) => {
    const response = await boardApi.put<ApiResponse<StoryRecord[]>>(
      path("stories", "order"),
      { area, items },
    );
    return response.data.data;
  },

  loginCode: async (id: string) => {
    const response = await boardApi.get<ApiResponse<Prd2qaLoginCode>>(
      path("people", id, "login-code"),
    );
    return response.data.data;
  },
};
