import { frontmatter } from "fumadocs-core/content/md/frontmatter";

/**
 * Reads one YAML document with the parser fumadocs already uses for page
 * frontmatter, so the board adds no YAML dependency. A document separator
 * (`---` on its own line) would end the document early; content files never
 * hold one.
 */
export function parseYaml(text: string): unknown {
  if (!text.trim()) return undefined;
  try {
    return frontmatter(`---\n${text}\n---\n`).data;
  } catch (error) {
    throw new Error(describeYamlError(error));
  }
}

// js-yaml reads only the text between the delimiters and counts lines from 0.
function describeYamlError(error: unknown) {
  if (!(error instanceof Error)) return String(error);
  const mark = (error as Error & { mark?: { line?: number } }).mark;
  const reason = (error as Error & { reason?: string }).reason;
  if (mark && typeof mark.line === "number" && reason) {
    return `YAML: ${reason} (line ${mark.line + 1})`;
  }
  return `YAML: ${error.message}`;
}
