import type {
  ElementBox,
  ElementPoint,
  ScreenStatus,
  StoryboardStory,
} from "@/features/prd2qa/types/content";

/** What pages hand to client components: one language, serializable. */

/** API data the server already fetched for this render, and when. */
export type Initial<T> = { data: T; at: number } | undefined;

export type ScreenRef = { id: string; name: string };

export type ScreenBoxModel = ScreenRef & { initialStatus: ScreenStatus };

export type StoryboardAreaModel = {
  id: string;
  name: string;
  root: string;
  groups: { id: string; name: string; screens: ScreenBoxModel[] }[];
  /** The area's own screens, storyboard order first: what a step can be. */
  screens: ScreenBoxModel[];
  /**
   * The content file's key user stories in both languages, before the
   * board's changes are laid over them.
   */
  stories: StoryboardStory[];
};

export type ShotModel = {
  state: string;
  name: string;
  file: string;
  capturedAt: string;
  viewport: [number, number];
};

export type ElementModel = {
  no: number;
  label: string;
  kind: "act" | "nav" | "tab";
  to?: ScreenRef;
  tabs?: { state: string; name: string; hasShot: boolean }[];
  box?: ElementBox;
  pt?: ElementPoint;
};

/**
 * A requirement topic with the TCs that check it. The last topic may be the
 * TCs that match no topic (`isOther`), with no name or requirements.
 */
export type RequirementTopicModel = {
  name: string;
  isOther: boolean;
  items: (
    | { kind: "req"; id: string; text: string | null }
    | { kind: "oos"; text: string }
  )[];
  tcs: TcModel[];
};

/** A TC as the SRS example columns read: 상황 / 동작 / 결과. */
export type TcModel = {
  id: string;
  ref: string;
  situation: string;
  action: string;
  result: string;
  isAdded: boolean;
  /** The developer's check from the content, used while the board has none. */
  contentDev: { by: string; at: string; src: string } | null;
  /** Development still under way, from the content, used while unchecked. */
  contentWip: { src: string } | null;
};

export type ScreenDetailModel = {
  id: string;
  area: string;
  name: string;
  /** The screen's route in the product, for a desktop page's address bar. */
  path: string;
  initialStatus: ScreenStatus;
  shots: ShotModel[];
  missingReason: string | null;
  /** With no shot: the page size of the nearest screen that has one. */
  placeholderViewport: [number, number] | null;
  elements: ElementModel[];
  topics: RequirementTopicModel[];
  tcs: TcModel[];
  /** What a new post on this screen can point at. */
  linkOptions: PostLinkOptions;
};

/** A screen's items and TCs, for a post to point at (`EL-<no>`, TC IDs). */
export type PostLinkOptions = {
  elements: { no: number; label: string }[];
  tcs: { id: string; ref: string; summary: string }[];
};

export type PrdFeatureModel =
  | {
      isOos: false;
      id: string;
      name: string;
      value: string;
      specs: string[];
      screens: ScreenRef[];
    }
  | { isOos: true; name: string; value: string };

export type PrdModel = {
  version: string;
  overview: { label: string; text: string }[];
  story: string;
  /**
   * The key user stories of the first area, from the content file in both
   * languages; the page lays the board's changes over them as the
   * storyboard does.
   */
  stories: { area: string; base: StoryboardStory[] } | null;
  features: PrdFeatureModel[];
};
