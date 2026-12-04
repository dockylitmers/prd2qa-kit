import type {
  PostResolution,
  PostStatus,
  PostSummary,
  PostType,
  Prd2qaUser,
  TcCheckRole,
} from "@/features/prd2qa/types/api";

/** Each type's statuses in order; any type may be put on hold (`pending`). */
export const POST_STATUS_FLOW: Record<PostType, PostStatus[]> = {
  bug: ["new", "triaged", "fixing", "retest", "pending", "closed"],
  opinion: [
    "new",
    "reviewing",
    "reviewed",
    "implementing",
    "retest",
    "pending",
    "closed",
  ],
  question: ["new", "answered", "pending", "closed"],
};

/** The reasons a post of each type can be closed with. */
export const RESOLUTIONS: Record<PostType, PostResolution[]> = {
  opinion: ["handled_by_data", "implemented", "declined", "merged"],
  bug: ["fixed", "cannot_reproduce", "intended", "merged"],
  question: ["answered", "merged", "not_needed"],
};

export function isOpenPost(post: Pick<PostSummary, "status">) {
  return post.status !== "closed";
}

/** The team (admins and developers) sets a screen's status; clients see it. */
export function canChangeScreenStatus(user: Prd2qaUser) {
  return user.role === "admin" || user.role === "dev";
}

/** The TC columns a user may mark: their own role's, or both for admins. */
export function tcRolesFor(user: Prd2qaUser): TcCheckRole[] {
  if (user.role === "admin") return ["dev", "client"];
  return [user.role];
}

/** Where a developer's check came from (GitHub) is for the team only. */
export function seesCheckSources(user: Prd2qaUser) {
  return user.role === "admin" || user.role === "dev";
}

export type PostAction = "fixed" | "retestPass" | "retestFail";

/**
 * One-step bug actions, for anyone: mark it fixed (fixing → retest), or pass
 * or fail its retest (retest → closed, or back to fixing). The status menu
 * sets any other status.
 */
export function postActionsFor(
  post: Pick<PostSummary, "type" | "status">,
): PostAction[] {
  if (post.type !== "bug") return [];
  if (post.status === "fixing") return ["fixed"];
  if (post.status === "retest") return ["retestPass", "retestFail"];
  return [];
}

export const POST_ACTION_TARGET: Record<PostAction, PostStatus> = {
  fixed: "retest",
  retestPass: "closed",
  retestFail: "fixing",
};

/** The team and the author may say which phone a post is about. */
export function canChangeDevice(
  post: Pick<PostSummary, "author">,
  user: Prd2qaUser,
) {
  return (
    user.role === "admin" || user.role === "dev" || post.author.id === user.id
  );
}

/** The author and admins may change a post's title and text. */
export function canEditPost(
  post: Pick<PostSummary, "author">,
  user: Prd2qaUser,
) {
  return user.role === "admin" || post.author.id === user.id;
}

export function canAddIssue(
  post: Pick<PostSummary, "author">,
  user: Prd2qaUser,
) {
  return user.role === "admin" || post.author.id === user.id;
}

/** The author and admins may delete a comment. */
export function canDeleteComment(
  comment: { author: { id: string } },
  user: Prd2qaUser,
) {
  return user.role === "admin" || comment.author.id === user.id;
}
