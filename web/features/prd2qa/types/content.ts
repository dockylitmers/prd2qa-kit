/**
 * The board's content files under `docs/prd2qa/`, as validated by
 * `lib/content-schema.ts`. Every text a viewer reads comes in both languages;
 * requirement and SRS example wording is never copied here, only pointed at
 * by ID and read from `docs/srs`.
 */

export const PRD2QA_LANGS = ["ko", "en"] as const;
export type Prd2qaLang = (typeof PRD2QA_LANGS)[number];

export type I18nText = Record<Prd2qaLang, string>;

export const SCREEN_STATUSES = [
  "plan",
  "dev",
  "built",
  "review",
  "done",
] as const;
export type ScreenStatus = (typeof SCREEN_STATUSES)[number];

export type ProjectArea = {
  id: string;
  name: I18nText;
  root: I18nText;
};

export type Project = {
  /** Prefix of discussion codes (PS-12). */
  key: string;
  name: I18nText;
  areas: ProjectArea[];
};

export type PrdOverviewRow = { label: I18nText; text: I18nText };

export type PrdFeature =
  | {
      oos?: false;
      id: string;
      name: I18nText;
      value: I18nText;
      specs: I18nText[];
      screens: string[];
    }
  | { oos: true; name: I18nText; value: I18nText };

export type Prd = {
  version: string;
  overview: PrdOverviewRow[];
  story: I18nText;
  features: PrdFeature[];
};

export type StoryboardGroup = { id: string; name: I18nText; screens: string[] };
export type StoryboardStory = { id: string; title: I18nText; steps: string[] };
export type StoryboardArea = {
  groups: StoryboardGroup[];
  stories: StoryboardStory[];
};

export type Storyboard = { areas: Record<string, StoryboardArea> };

export type ScreenShot = {
  state: string;
  name: I18nText;
  file: string;
  capturedAt: string;
  viewport: [number, number];
};

/** [left, top, width, height] in % of the screenshot. */
export type ElementBox = [number, number, number, number];
/** [x, y] in % of the screenshot. */
export type ElementPoint = [number, number];

export type ScreenElement = {
  no: number;
  label: I18nText;
  kind: "act" | "nav" | "tab";
  /** Screen the element leads to (kind nav). */
  to?: string;
  /** Shot states the element switches between (kind tab). */
  tabs?: string[];
  box?: ElementBox;
  pt?: ElementPoint;
};

export type RequirementItem = { ref: string } | { oos: I18nText };

export type RequirementTopic = {
  topic: I18nText;
  items: RequirementItem[];
};

/** A developer's check already made on GitHub, before the board. */
export type ScreenTcDevCheck = {
  /** Who checked it, 1-40 characters. */
  by: string;
  /** When, ISO 8601 with a time zone. */
  at: string;
  /** The GitHub issues or PRs, `#1011` or `#1011, #1020`. */
  src: string;
};

/** Development still under way on GitHub, so the TC is not checkable yet. */
export type ScreenTcDevWip = {
  /** The open GitHub issues or PRs, `#1101` or `#1101, #1102`. */
  src: string;
};

export type ScreenTc = {
  id: string;
  ref: string;
  /** An SRS example row (`| E4 | FR | 상황 | 동작 | 결과 |`) on that page. */
  srs?: { page: string; example: string };
  /** A check the SRS has no example for. */
  added?: { given: I18nText; when: I18nText; then: I18nText };
  /** Shown as the developer's check while the board has none of its own. */
  dev?: ScreenTcDevCheck;
  /** Shown as "in development" when there is no check; never with `dev`. */
  wip?: ScreenTcDevWip;
};

export type Screen = {
  id: string;
  area: string;
  path: string;
  name: I18nText;
  initialStatus: ScreenStatus;
  shots: ScreenShot[];
  missingReason?: I18nText;
  elements: ScreenElement[];
  requirements: RequirementTopic[];
  tcs: ScreenTc[];
};

export type Prd2qaContent = {
  project: Project;
  prd: Prd;
  storyboard: Storyboard;
  screens: Screen[];
};
