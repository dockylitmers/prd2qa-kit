import type {
  I18nText,
  Prd2qaContent,
  Prd2qaLang,
  Screen,
  ScreenTc,
} from "@/features/prd2qa/types/content";
import type { SrsIndex } from "@/features/prd2qa/types/srs";
import type {
  PostLinkOptions,
  PrdModel,
  ScreenBoxModel,
  ScreenDetailModel,
  ScreenRef,
  StoryboardAreaModel,
  TcModel,
} from "@/features/prd2qa/types/view";

export function pick(text: I18nText, lang: Prd2qaLang) {
  return text[lang] || text.ko;
}

function screenIndex(content: Prd2qaContent) {
  return new Map(content.screens.map((screen) => [screen.id, screen]));
}

function toBox(screen: Screen, lang: Prd2qaLang): ScreenBoxModel {
  return {
    id: screen.id,
    name: pick(screen.name, lang),
    initialStatus: screen.initialStatus,
  };
}

/**
 * Every area in project order, each with its groups, its own screens (those
 * in its groups, then any other screen of the area) and its content stories.
 */
export function buildStoryboardAreas(
  content: Prd2qaContent,
  lang: Prd2qaLang,
): StoryboardAreaModel[] {
  const screens = screenIndex(content);
  const boxes = (ids: string[]) =>
    ids.flatMap((id) => {
      const screen = screens.get(id);
      return screen ? [toBox(screen, lang)] : [];
    });

  return content.project.areas.map((area) => {
    const board = content.storyboard.areas[area.id];
    const groups = board?.groups ?? [];
    const own = new Set([
      ...groups.flatMap((group) => group.screens),
      ...content.screens
        .filter((screen) => screen.area === area.id)
        .map((screen) => screen.id),
    ]);
    return {
      id: area.id,
      name: pick(area.name, lang),
      root: pick(area.root, lang),
      groups: groups.map((group) => ({
        id: group.id,
        name: pick(group.name, lang),
        screens: boxes(group.screens),
      })),
      screens: boxes([...own]),
      stories: board?.stories ?? [],
    };
  });
}

/**
 * What a post about the screen can point at: its numbered items and its
 * TCs, each TC with the line a reviewer recognizes it by.
 */
export function buildPostLinkOptions(
  screen: Screen,
  srs: SrsIndex,
  lang: Prd2qaLang,
): PostLinkOptions {
  return {
    elements: screen.elements.map((element) => ({
      no: element.no,
      label: pick(element.label, lang),
    })),
    tcs: screen.tcs.map((tc) => {
      const model = buildTc(tc, srs, lang);
      return {
        id: model.id,
        ref: model.ref,
        summary: [model.action, model.result].filter(Boolean).join(" → "),
      };
    }),
  };
}

/**
 * The page size a screen with no shot would have: that of the screen in its
 * area sharing the longest path with it, so a missing admin page still draws
 * as a desktop page.
 */
export function placeholderViewportOf(
  screen: Screen,
  content: Prd2qaContent,
): [number, number] | null {
  if (screen.shots.length > 0) return null;
  const segments = (route: string) => route.split("/").filter(Boolean);
  const own = segments(screen.path);
  let nearest: { shared: number; viewport: [number, number] } | null = null;
  for (const other of content.screens) {
    const shot = other.shots[0];
    if (!shot || other.area !== screen.area) continue;
    const theirs = segments(other.path);
    let shared = 0;
    while (shared < own.length && own[shared] === theirs[shared]) shared += 1;
    if (!nearest || shared > nearest.shared) {
      nearest = { shared, viewport: shot.viewport };
    }
  }
  return nearest?.viewport ?? null;
}

export function buildScreenDetail(
  screen: Screen,
  content: Prd2qaContent,
  srs: SrsIndex,
  lang: Prd2qaLang,
): ScreenDetailModel {
  const screens = screenIndex(content);
  const shotStates = new Map(screen.shots.map((shot) => [shot.state, shot]));
  const tcs = screen.tcs.map((tc) => buildTc(tc, srs, lang));
  const ref = (id: string): ScreenRef | undefined => {
    const target = screens.get(id);
    return target ? { id, name: pick(target.name, lang) } : undefined;
  };

  return {
    id: screen.id,
    area: screen.area,
    name: pick(screen.name, lang),
    path: screen.path,
    initialStatus: screen.initialStatus,
    shots: screen.shots.map((shot) => ({
      state: shot.state,
      name: pick(shot.name, lang),
      file: shot.file,
      capturedAt: shot.capturedAt,
      viewport: shot.viewport,
    })),
    missingReason: screen.missingReason
      ? pick(screen.missingReason, lang)
      : null,
    placeholderViewport: placeholderViewportOf(screen, content),
    elements: screen.elements.map((element) => ({
      no: element.no,
      label: pick(element.label, lang),
      kind: element.kind,
      to: element.to ? ref(element.to) : undefined,
      tabs: element.tabs?.map((state) => {
        const shot = shotStates.get(state);
        return {
          state,
          name: shot ? pick(shot.name, lang) : state,
          hasShot: Boolean(shot),
        };
      }),
      box: element.box,
      pt: element.pt,
    })),
    topics: groupTcsByTopic(screen, tcs).map(({ topic, tcs: topicTcs }) => ({
      name: topic ? pick(topic.topic, lang) : "",
      isOther: !topic,
      tcs: topicTcs,
      items: (topic?.items ?? []).map((item) =>
        "ref" in item
          ? {
              kind: "req" as const,
              id: item.ref,
              text: srs.requirements[item.ref]
                ? pick(srs.requirements[item.ref].text, lang)
                : null,
            }
          : { kind: "oos" as const, text: pick(item.oos, lang) },
      ),
    })),
    tcs,
    linkOptions: buildPostLinkOptions(screen, srs, lang),
  };
}

/** `#1011,#1020` as `#1011, #1020`. */
function refsText(src: string) {
  return src
    .split(",")
    .map((ref) => ref.trim())
    .join(", ");
}

function buildTc(tc: ScreenTc, srs: SrsIndex, lang: Prd2qaLang): TcModel {
  const contentDev = tc.dev
    ? { by: tc.dev.by.trim(), at: tc.dev.at, src: refsText(tc.dev.src) }
    : null;
  const contentWip = tc.wip ? { src: refsText(tc.wip.src) } : null;
  if (tc.added) {
    return {
      id: tc.id,
      ref: tc.ref,
      situation: pick(tc.added.given, lang),
      action: pick(tc.added.when, lang),
      result: pick(tc.added.then, lang),
      isAdded: true,
      contentDev,
      contentWip,
    };
  }
  const example = tc.srs
    ? srs.examples[`${tc.srs.page}#${tc.srs.example}`]
    : undefined;
  return {
    id: tc.id,
    ref: tc.ref,
    situation: example ? pick(example.situation, lang) : "",
    action: example ? pick(example.action, lang) : "",
    result: example ? pick(example.result, lang) : "",
    isAdded: false,
    contentDev,
    contentWip,
  };
}

/**
 * Each requirement topic with its TCs: a TC goes under the first topic
 * listing its requirement. TCs no topic lists come last, under a topic of
 * their own (`topic: null`), only when there are any.
 */
export function groupTcsByTopic<T extends { ref: string }>(
  screen: Pick<Screen, "requirements">,
  tcs: T[],
): { topic: Screen["requirements"][number] | null; tcs: T[] }[] {
  const groups = screen.requirements.map((topic) => ({
    topic,
    tcs: [] as T[],
  }));
  const others: T[] = [];
  for (const tc of tcs) {
    const group = groups.find(({ topic }) =>
      topic.items.some((item) => "ref" in item && item.ref === tc.ref),
    );
    (group ? group.tcs : others).push(tc);
  }
  return others.length > 0 ? [...groups, { topic: null, tcs: others }] : groups;
}

export function buildPrd(content: Prd2qaContent, lang: Prd2qaLang): PrdModel {
  const screens = screenIndex(content);
  const firstArea = content.project.areas[0]?.id;

  return {
    version: content.prd.version,
    overview: content.prd.overview.map((row) => ({
      label: pick(row.label, lang),
      text: pick(row.text, lang),
    })),
    story: pick(content.prd.story, lang),
    stories: firstArea
      ? {
          area: firstArea,
          base: content.storyboard.areas[firstArea]?.stories ?? [],
        }
      : null,
    features: content.prd.features.map((feature) =>
      feature.oos
        ? {
            isOos: true as const,
            name: pick(feature.name, lang),
            value: pick(feature.value, lang),
          }
        : {
            isOos: false as const,
            id: feature.id,
            name: pick(feature.name, lang),
            value: pick(feature.value, lang),
            specs: feature.specs.map((spec) => pick(spec, lang)),
            screens: feature.screens.flatMap((id) => {
              const screen = screens.get(id);
              return screen ? [{ id, name: pick(screen.name, lang) }] : [];
            }),
          },
    ),
  };
}

/** Screens in storyboard order, for pickers and the discussions filter. */
export function buildScreenOptions(
  content: Prd2qaContent,
  lang: Prd2qaLang,
): ScreenRef[] {
  const screens = screenIndex(content);
  const seen = new Set<string>();
  const options: ScreenRef[] = [];
  const add = (id: string) => {
    const screen = screens.get(id);
    if (!screen || seen.has(id)) return;
    seen.add(id);
    options.push({ id, name: pick(screen.name, lang) });
  };
  for (const area of content.project.areas) {
    for (const group of content.storyboard.areas[area.id]?.groups ?? []) {
      for (const id of group.screens) add(id);
    }
  }
  for (const screen of content.screens) add(screen.id);
  return options;
}
