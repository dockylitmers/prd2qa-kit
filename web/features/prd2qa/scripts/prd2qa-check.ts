/**
 * `bun run prd2qa:check [content folder]`
 *
 * Checks the board content against the SRS: docs/prd2qa by default, with
 * shot files under its shots folder. Exits 1 when there is any error;
 * warnings are printed and do not fail.
 */
import path from "node:path";

import { checkPrd2qaContent } from "@/features/prd2qa/lib/content-check";
import {
  type ContentProblem,
  loadPrd2qaContent,
  loadSrsIndex,
  resolvePrd2qaPaths,
  shotFileExists,
} from "@/features/prd2qa/lib/content-files";

function readArgs(argv: string[]) {
  const defaults = resolvePrd2qaPaths();
  const folder = argv.find((arg) => !arg.startsWith("--"));
  const contentDir = folder ? path.resolve(folder) : defaults.contentDir;
  return {
    contentDir,
    shotsDir: path.join(contentDir, "shots"),
    srsDir: defaults.srsDir,
  };
}

function printProblems(problems: ContentProblem[]) {
  const byFile = new Map<string, ContentProblem[]>();
  for (const problem of problems) {
    byFile.set(problem.file, [...(byFile.get(problem.file) ?? []), problem]);
  }
  for (const [file, list] of [...byFile].sort(([a], [b]) =>
    a.localeCompare(b),
  )) {
    console.log(file);
    for (const problem of list) {
      console.log(
        `  ${problem.level === "error" ? "✗" : "!"} ${problem.message}`,
      );
    }
  }
}

const { contentDir, shotsDir, srsDir } = readArgs(process.argv.slice(2));
const { content, problems } = loadPrd2qaContent(contentDir);
const srs = loadSrsIndex(srsDir);
problems.push(
  ...checkPrd2qaContent(content, srs, {
    shotExists: (file) => shotFileExists(shotsDir, file),
  }),
);

const errors = problems.filter((problem) => problem.level === "error").length;
const warnings = problems.length - errors;
printProblems(problems);
console.log(
  `prd2qa:check ${path.relative(process.cwd(), contentDir) || "."} — ${content.screens.length} screens, ${errors} errors, ${warnings} warnings`,
);
process.exit(errors > 0 ? 1 : 0);
