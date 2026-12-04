import { type ZodType, z } from "zod";

import {
  type I18nText,
  type Prd,
  type PrdFeature,
  type Project,
  type RequirementItem,
  SCREEN_STATUSES,
  type Screen,
  type ScreenTc,
  type Storyboard,
} from "@/features/prd2qa/types/content";

const SCREEN_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const PROJECT_KEY = /^[A-Z][A-Z0-9]*$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** js-yaml turns unquoted dates into Date objects; the board keeps text. */
function dateToText(value: unknown) {
  return value instanceof Date ? value.toISOString().slice(0, 10) : value;
}

const plain = z.preprocess(
  dateToText,
  z
    .union([z.string(), z.number()], {
      error: (issue) =>
        issue.input === undefined ? "is missing" : "must be text",
    })
    .transform((value) => String(value).trim()),
);
const filled = plain.pipe(z.string().min(1, "is empty"));
const i18n: ZodType<I18nText> = z.object({ ko: filled, en: filled });
const screenId = z
  .string()
  .regex(SCREEN_ID, "use lower-case letters, digits and hyphens");
const percent = z.number().min(0).max(100);

/** Picks the schema by a look at the raw value, so errors name one shape. */
function either<A, B>(
  isFirst: (value: unknown) => boolean,
  first: ZodType<A>,
  second: ZodType<B>,
): ZodType<A | B> {
  return z.unknown().transform((value, ctx) => {
    const result = (isFirst(value) ? first : second).safeParse(value);
    if (result.success) return result.data;
    for (const issue of result.error.issues) {
      ctx.addIssue({
        code: "custom",
        message: issue.message,
        path: issue.path as PropertyKey[],
      });
    }
    return z.NEVER;
  }) as unknown as ZodType<A | B>;
}

const projectSchema: ZodType<Project> = z.object({
  key: z.string().regex(PROJECT_KEY, "use capital letters and digits (PS)"),
  name: i18n,
  areas: z
    .array(z.object({ id: screenId, name: i18n, root: i18n }))
    .min(1, "needs at least one area"),
});

const prdFeatureSchema: ZodType<PrdFeature> = either(
  (value) => isRecord(value) && value.oos === true,
  z.object({ oos: z.literal(true), name: i18n, value: i18n }),
  z.object({
    oos: z.literal(false).optional(),
    id: filled,
    name: i18n,
    value: i18n,
    specs: z.array(i18n).default([]),
    screens: z.array(screenId).default([]),
  }),
);

const prdSchema: ZodType<Prd> = z.object({
  version: filled,
  overview: z.array(z.object({ label: i18n, text: i18n })).default([]),
  story: i18n,
  features: z.array(prdFeatureSchema).default([]),
});

const storyboardSchema: ZodType<Storyboard> = z.object({
  areas: z.record(
    z.string(),
    z.object({
      groups: z
        .array(
          z.object({
            id: screenId,
            name: i18n,
            screens: z.array(screenId).default([]),
          }),
        )
        .default([]),
      stories: z
        .array(
          z.object({
            id: screenId,
            title: i18n,
            steps: z.array(screenId).min(1, "needs at least one step"),
          }),
        )
        .default([]),
    }),
  ),
});

const requirementItemSchema: ZodType<RequirementItem> = either(
  (value) => isRecord(value) && "oos" in value,
  z.object({ oos: i18n }),
  z.object({ ref: filled }),
);

// The content's YAML keeps times as text, so the zone is checked as written.
const ISO_WITH_ZONE =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,9})?)?(Z|[+-]\d{2}:\d{2})$/;
const GITHUB_REFS = /^#\d+(\s*,\s*#\d+)*$/;

const githubRefs = z
  .string()
  .trim()
  .regex(GITHUB_REFS, "#1011 or #1011, #1020");

const devCheckSchema = z.object({
  by: z.string().trim().min(1).max(40),
  at: z
    .string()
    .regex(
      ISO_WITH_ZONE,
      "ISO 8601 with a time zone, like 2026-10-20T10:00:00+09:00",
    )
    .refine((value) => !Number.isNaN(Date.parse(value)), "not a real time"),
  src: githubRefs,
});

const devWipSchema = z.object({ src: githubRefs });

const tcSchema: ZodType<ScreenTc> = z
  .object({
    id: filled,
    ref: filled,
    srs: z.object({ page: filled, example: filled }).optional(),
    // biome-ignore lint/suspicious/noThenProperty: given/when/then is the content file's own wording
    added: z.object({ given: i18n, when: i18n, then: i18n }).optional(),
    dev: devCheckSchema.optional(),
    wip: devWipSchema.optional(),
  })
  .refine((tc) => Boolean(tc.srs) !== Boolean(tc.added), {
    message: "needs exactly one of srs or added",
  })
  .refine((tc) => !(tc.dev && tc.wip), {
    message: "is checked (dev) or still in development (wip), not both",
    path: ["wip"],
  });

const screenSchema: ZodType<Screen> = z
  .object({
    id: screenId,
    area: screenId,
    path: filled,
    name: i18n,
    initialStatus: z.enum(SCREEN_STATUSES),
    shots: z
      .array(
        z.object({
          state: filled,
          name: i18n,
          file: filled.pipe(z.string().startsWith("/", "starts with /")),
          capturedAt: filled,
          viewport: z.tuple([z.number().positive(), z.number().positive()]),
        }),
      )
      .default([]),
    missingReason: i18n.optional(),
    elements: z
      .array(
        z.object({
          no: z.number().int().positive(),
          label: i18n,
          kind: z.enum(["act", "nav", "tab"]),
          to: screenId.optional(),
          tabs: z.array(filled).optional(),
          box: z.tuple([percent, percent, percent, percent]).optional(),
          pt: z.tuple([percent, percent]).optional(),
        }),
      )
      .default([]),
    requirements: z
      .array(z.object({ topic: i18n, items: z.array(requirementItemSchema) }))
      .default([]),
    tcs: z.array(tcSchema).default([]),
  })
  .refine((screen) => screen.shots.length > 0 || screen.missingReason, {
    message: "needs a shot or a missingReason",
    path: ["shots"],
  });

export type Parsed<T> =
  | { ok: true; value: T }
  | { ok: false; problems: string[] };

function parseWith<T>(schema: ZodType<T>, data: unknown): Parsed<T> {
  const result = schema.safeParse(data);
  if (result.success) return { ok: true, value: result.data };
  return {
    ok: false,
    problems: result.error.issues.map((issue) =>
      issue.path.length > 0
        ? `${issue.path.join(".")}: ${issue.message}`
        : issue.message,
    ),
  };
}

export const parseProject = (data: unknown) => parseWith(projectSchema, data);
export const parsePrd = (data: unknown) => parseWith(prdSchema, data);
export const parseStoryboard = (data: unknown) =>
  parseWith(storyboardSchema, data);
export const parseScreen = (data: unknown) => parseWith(screenSchema, data);
