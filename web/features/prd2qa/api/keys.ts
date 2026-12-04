import type { PostListQuery } from "@/features/prd2qa/types/api";

/** Board query keys, all under `prd2qa` so a sign-out can clear them at once. */
export const prd2qaKeys = {
  all: ["prd2qa"] as const,
  statuses: ["prd2qa", "screens", "status"] as const,
  history: (screenId: string) =>
    ["prd2qa", "screens", screenId, "history"] as const,
  tcChecks: (screenId: string) => ["prd2qa", "tc-checks", screenId] as const,
  posts: {
    all: ["prd2qa", "posts"] as const,
    list: (query: PostListQuery) => ["prd2qa", "posts", "list", query] as const,
    detail: (code: string) => ["prd2qa", "posts", "detail", code] as const,
  },
  people: ["prd2qa", "people"] as const,
  mentionable: ["prd2qa", "people", "mentionable"] as const,
  notifications: {
    all: ["prd2qa", "notifications"] as const,
    list: ["prd2qa", "notifications", "list"] as const,
    unread: ["prd2qa", "notifications", "unread"] as const,
  },
  stories: ["prd2qa", "stories"] as const,
};
