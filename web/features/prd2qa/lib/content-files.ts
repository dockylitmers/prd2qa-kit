import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import {
  type Parsed,
  parsePrd,
  parseProject,
  parseScreen,
  parseStoryboard,
} from "@/features/prd2qa/lib/content-schema";
import { shotFileForUrl } from "@/features/prd2qa/lib/shot-files";
import {
  buildSrsIndex,
  type SrsPageSource,
} from "@/features/prd2qa/lib/srs-tables";
import { parseYaml } from "@/features/prd2qa/lib/yaml";
import type {
  Prd,
  Prd2qaContent,
  Project,
  Screen,
  Storyboard,
} from "@/features/prd2qa/types/content";
import type { SrsIndex } from "@/features/prd2qa/types/srs";

export type ContentProblem = {
  /** Path under the content folder (screens/home.yaml). */
  file: string;
  message: string;
  level: "error" | "warning";
};

export type Prd2qaPaths = {
  contentDir: string;
  srsDir: string;
  /**
   * docs/prd2qa/shots, served at /prd2qa/shots/… only after the login
   * check (never from the public folder).
   */
  shotsDir: string;
};

const EMPTY_PROJECT: Project = {
  key: "QA",
  name: { ko: "", en: "" },
  areas: [],
};
const EMPTY_PRD: Prd = {
  version: "",
  overview: [],
  story: { ko: "", en: "" },
  features: [],
};
const EMPTY_STORYBOARD: Storyboard = { areas: {} };

/**
 * The web app runs with apps/web as its working directory and the check
 * command with the repository root; both reach the same folders.
 */
export function resolvePrd2qaPaths(
  cwd = process.cwd(),
  env: Record<string, string | undefined> = process.env,
): Prd2qaPaths {
  const repoRoot =
    existsSync(path.join(cwd, "docs", "prd2qa")) ||
    existsSync(path.join(cwd, "docs", "srs"))
      ? cwd
      : path.resolve(cwd, "..", "..");
  // PRD2QA_CONTENT_DIR / PRD2QA_SRS_DIR: other folders, relative to the
  // repository root or absolute.
  const contentDir = path.resolve(
    repoRoot,
    env.PRD2QA_CONTENT_DIR?.trim() || path.join("docs", "prd2qa"),
  );
  return {
    contentDir,
    srsDir: path.resolve(
      repoRoot,
      env.PRD2QA_SRS_DIR?.trim() || path.join("docs", "srs"),
    ),
    shotsDir: path.join(contentDir, "shots"),
  };
}

function readYamlFile(
  dir: string,
  file: string,
  problems: ContentProblem[],
): unknown {
  const fullPath = path.join(dir, file);
  if (!existsSync(fullPath)) {
    problems.push({ file, message: "file is missing", level: "error" });
    return undefined;
  }
  try {
    const data = parseYaml(readFileSync(fullPath, "utf8"));
    if (data === undefined) {
      problems.push({ file, message: "file is empty", level: "error" });
    }
    return data;
  } catch (error) {
    problems.push({
      file,
      message: error instanceof Error ? error.message : String(error),
      level: "error",
    });
    return undefined;
  }
}

function report<T>(
  file: string,
  parsed: Parsed<T>,
  problems: ContentProblem[],
): T | undefined {
  if (parsed.ok) return parsed.value;
  for (const message of parsed.problems) {
    problems.push({ file, message, level: "error" });
  }
  return undefined;
}

/**
 * Reads and validates every content file. A file that fails validation is
 * reported and left out (a screen) or replaced by an empty value (the
 * project, PRD and storyboard), so the board still opens.
 */
export function loadPrd2qaContent(contentDir: string): {
  content: Prd2qaContent;
  problems: ContentProblem[];
} {
  const problems: ContentProblem[] = [];
  const read = (file: string) => readYamlFile(contentDir, file, problems);
  const readAs = <T>(file: string, parse: (data: unknown) => Parsed<T>) => {
    const data = read(file);
    return data === undefined ? undefined : report(file, parse(data), problems);
  };

  const project = readAs("project.yaml", parseProject) ?? EMPTY_PROJECT;
  const prd = readAs("prd.yaml", parsePrd) ?? EMPTY_PRD;
  const storyboard =
    readAs("storyboard.yaml", parseStoryboard) ?? EMPTY_STORYBOARD;

  const screensDir = path.join(contentDir, "screens");
  const screenFiles = existsSync(screensDir)
    ? readdirSync(screensDir)
        .filter((name) => name.endsWith(".yaml"))
        .sort()
    : [];
  const screens: Screen[] = [];
  for (const name of screenFiles) {
    const file = `screens/${name}`;
    const screen = readAs(file, parseScreen);
    if (!screen) continue;
    if (screen.id !== name.replace(/\.yaml$/, "")) {
      problems.push({
        file,
        message: `id "${screen.id}" does not match the file name`,
        level: "error",
      });
      continue;
    }
    screens.push(screen);
  }

  return { content: { project, prd, storyboard, screens }, problems };
}

function listMdx(dir: string, prefix = ""): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const relative = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      return listMdx(path.join(dir, entry.name), relative);
    }
    return entry.name.endsWith(".mdx") && !entry.name.endsWith(".en.mdx")
      ? [relative]
      : [];
  });
}

/** Every SRS page with its English file when there is one. */
export function readSrsPages(srsDir: string): SrsPageSource[] {
  return listMdx(srsDir)
    .sort()
    .map((relative) => {
      const page = relative.replace(/\.mdx$/, "");
      const enPath = path.join(srsDir, `${page}.en.mdx`);
      return {
        page,
        ko: readFileSync(path.join(srsDir, relative), "utf8"),
        en: existsSync(enPath) ? readFileSync(enPath, "utf8") : undefined,
      };
    });
}

export function loadSrsIndex(srsDir: string): SrsIndex {
  return buildSrsIndex(readSrsPages(srsDir));
}

export function shotFileExists(shotsDir: string, url: string) {
  const file = shotFileForUrl(shotsDir, url);
  return file !== null && existsSync(file);
}
