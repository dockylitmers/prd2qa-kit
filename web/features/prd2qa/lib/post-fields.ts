import type { BugField } from "@/features/prd2qa/lib/text";
import type {
  PostDevice,
  PostSummary,
  PostType,
} from "@/features/prd2qa/types/api";

export const POST_DEVICES: PostDevice[] = ["ios", "android", "both"];
export const BUG_FIELDS: BugField[] = ["steps", "expected", "actual"];

export type BugFieldValues = Record<BugField, string>;

export const NO_BUG_FIELDS: BugFieldValues = {
  steps: "",
  expected: "",
  actual: "",
};

/**
 * What a new post sends as text. A bug keeps its fields apart; any other
 * type gets what was written in them, under their heads, above the text.
 */
export function postText(
  type: PostType,
  body: string,
  fields: BugFieldValues,
  heads: Record<BugField, string>,
): { body: string } & Partial<BugFieldValues> {
  const filled = BUG_FIELDS.flatMap((field) => {
    const value = fields[field].trim();
    return value ? [{ field, value }] : [];
  });
  if (type === "bug") {
    return {
      body: body.trim(),
      ...Object.fromEntries(filled.map(({ field, value }) => [field, value])),
    };
  }
  const merged = filled.map(({ field, value }) => `${heads[field]}\n${value}`);
  return { body: [...merged, body.trim()].filter(Boolean).join("\n\n") };
}

export function hasBugFields(fields: Partial<Record<BugField, unknown>>) {
  return BUG_FIELDS.some((field) => {
    const value = fields[field];
    return typeof value === "string" && value.trim() !== "";
  });
}

/**
 * What a post list shows as its 내용, on one line (the list cuts it to
 * two): for a bug, what actually happened, or else the steps to reproduce,
 * or else its text, which mostly names the phone; for any other type, the
 * text.
 */
export function postContent(
  post: Pick<PostSummary, "type" | "body" | "actual" | "steps">,
) {
  const sources =
    post.type === "bug" ? [post.actual, post.steps, post.body] : [post.body];
  const source = sources.find((value) => value?.trim()) ?? "";
  return source.replace(/\s+/g, " ").trim();
}
