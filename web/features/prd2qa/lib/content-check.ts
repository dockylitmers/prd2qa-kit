import type { ContentProblem } from "@/features/prd2qa/lib/content-files";
import type { Prd2qaContent } from "@/features/prd2qa/types/content";
import type { SrsIndex } from "@/features/prd2qa/types/srs";

type CheckOptions = {
  shotExists: (file: string) => boolean;
};

/**
 * The cross-file rules of the content contract: every screen sits in the
 * storyboard once, every screen link leads to a screen, every requirement
 * and SRS example a screen points at is in the SRS, and every screen has its
 * shots or says why it has none. Shapes and both languages are checked when
 * the files are read (content-schema.ts).
 */
export function checkPrd2qaContent(
  content: Prd2qaContent,
  srs: SrsIndex,
  { shotExists }: CheckOptions,
): ContentProblem[] {
  const problems: ContentProblem[] = [];
  const error = (file: string, message: string) =>
    problems.push({ file, message, level: "error" });
  const warn = (file: string, message: string) =>
    problems.push({ file, message, level: "warning" });

  const { project, prd, storyboard, screens } = content;
  const screenIds = new Set(screens.map((screen) => screen.id));
  const areaIds = new Set(project.areas.map((area) => area.id));
  const placed = new Map<string, string[]>();

  for (const [areaId, area] of Object.entries(storyboard.areas)) {
    if (!areaIds.has(areaId)) {
      error("storyboard.yaml", `area "${areaId}" is not in project.yaml`);
    }
    for (const group of area.groups) {
      for (const id of group.screens) {
        placed.set(id, [...(placed.get(id) ?? []), areaId]);
        if (!screenIds.has(id)) {
          error(
            "storyboard.yaml",
            `${areaId}/${group.id}: screen "${id}" has no file`,
          );
        }
      }
    }
    for (const story of area.stories) {
      for (const id of story.steps) {
        if (!screenIds.has(id)) {
          error(
            "storyboard.yaml",
            `${areaId} story ${story.id}: step "${id}" has no file`,
          );
        }
      }
    }
  }

  for (const feature of prd.features) {
    if (feature.oos) continue;
    for (const id of feature.screens) {
      if (!screenIds.has(id)) {
        error("prd.yaml", `${feature.id}: screen "${id}" has no file`);
      }
    }
  }

  for (const screen of screens) {
    const file = `screens/${screen.id}.yaml`;
    const areas = placed.get(screen.id) ?? [];

    if (areas.length === 0) {
      error(file, "is not in storyboard.yaml");
    } else if (areas.length > 1) {
      error(file, `is in storyboard.yaml ${areas.length} times`);
    } else if (areas[0] !== screen.area) {
      error(file, `area "${screen.area}" but listed under "${areas[0]}"`);
    }
    if (!areaIds.has(screen.area)) {
      error(file, `area "${screen.area}" is not in project.yaml`);
    }

    const states = new Set<string>();
    for (const shot of screen.shots) {
      if (states.has(shot.state)) {
        error(file, `shot state "${shot.state}" appears twice`);
      }
      states.add(shot.state);
      if (!shotExists(shot.file)) {
        error(file, `shot file ${shot.file} is missing`);
      }
    }

    const numbers = new Set<number>();
    for (const element of screen.elements) {
      if (numbers.has(element.no)) {
        error(file, `element no ${element.no} appears twice`);
      }
      numbers.add(element.no);
      if (element.to && !screenIds.has(element.to)) {
        error(
          file,
          `element ${element.no}: screen "${element.to}" has no file`,
        );
      }
      for (const state of element.tabs ?? []) {
        if (!states.has(state)) {
          warn(file, `element ${element.no}: tab "${state}" has no shot`);
        }
      }
    }

    for (const topic of screen.requirements) {
      for (const item of topic.items) {
        if ("ref" in item && !srs.requirements[item.ref]) {
          error(file, `requirement ${item.ref} is not in the SRS`);
        }
      }
    }

    const tcIds = new Set<string>();
    for (const tc of screen.tcs) {
      if (tcIds.has(tc.id)) error(file, `${tc.id} appears twice`);
      tcIds.add(tc.id);
      if (!srs.requirements[tc.ref]) {
        error(file, `${tc.id}: requirement ${tc.ref} is not in the SRS`);
      }
      if (tc.srs) {
        const example = srs.examples[`${tc.srs.page}#${tc.srs.example}`];
        if (!example) {
          error(
            file,
            `${tc.id}: example ${tc.srs.example} is not on SRS page ${tc.srs.page}`,
          );
        } else if (!example.refs.includes(tc.ref)) {
          warn(
            file,
            `${tc.id}: example ${tc.srs.example} is for ${example.refs.join(", ")}, not ${tc.ref}`,
          );
        }
      }
    }
  }

  return problems;
}
