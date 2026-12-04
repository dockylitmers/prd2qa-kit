import type { I18nText } from "@/features/prd2qa/types/content";
import type {
  SrsExample,
  SrsIndex,
  SrsRequirement,
} from "@/features/prd2qa/types/srs";

const FRONTMATTER = /^---\r?\n([\s\S]*?)\r?\n---/;
const CODE_LINE = /^code:\s*["']?([^"'\r\n]+?)["']?\s*$/m;
// Feature rules (FR-3.1-007, FR-3.19-004A) and the other rule families the
// SRS numbers the same way: NF-UI-01, CP-30, GR-12, RF-03, PV-05, MS-08.
const RULE_ID_PATTERN =
  "(?:FR-\\d+(?:\\.\\d+)*-\\d+[A-Z]?|[A-Z]{2,3}(?:-[A-Z]{2,4})?-\\d+[A-Z]?)";
const RULE_ID = new RegExp(`^${RULE_ID_PATTERN}$`);
const RULE_ROW = new RegExp(`^\\|\\s*${RULE_ID_PATTERN}\\s*\\|`);
const ID_LIST = /\s*,\s*/;
const EXAMPLE_ROW = /^\|\s*E\d+\s*\|/;
const UNESCAPED_PIPE = /(?<!\\)\|/;

export type SrsPageRows = {
  code?: string;
  requirements: { id: string; text: string; owned: boolean }[];
  examples: {
    id: string;
    refs: string[];
    situation: string;
    action: string;
    result: string;
  }[];
};

/** One SRS page file in both languages, as read from disk. */
export type SrsPageSource = {
  /** Path under docs/srs without `.mdx` / `.en.mdx`. */
  page: string;
  ko: string;
  /** Missing when the page has no English file; Korean is used instead. */
  en?: string;
};

/** The rule ID prefix in a page's frontmatter (`code: FR-3.1`). */
export function readSrsPageCode(source: string): string | undefined {
  const matter = FRONTMATTER.exec(source)?.[1];
  return matter ? CODE_LINE.exec(matter)?.[1]?.trim() : undefined;
}

export function splitTableRow(line: string): string[] {
  return line
    .trim()
    .split(UNESCAPED_PIPE)
    .slice(1, -1)
    .map((cell) => cell.trim());
}

/**
 * Table cell markdown as the reader sees it: link labels without targets, no
 * emphasis or code marks, line breaks as spaces.
 */
export function plainSrsText(markdown: string): string {
  return markdown
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/(\*\*|__)(.+?)\1/g, "$2")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\\\|/g, "|")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Requirement rows (`| FR-3.1-001 | 문장 | 출처 |`, also NF-, CP- and the
 * other rule families) and example rows
 * (`| E4 | FR-3.1-007 | 상황 | 동작 | 결과 |`) of one page. A requirement row is
 * `owned` when the page's `code` is the ID's prefix: summary tables on other
 * pages repeat IDs with other wording.
 */
export function parseSrsPage(source: string): SrsPageRows {
  const code = readSrsPageCode(source);
  const rows: SrsPageRows = { code, requirements: [], examples: [] };

  for (const line of source.split(/\r?\n/)) {
    if (RULE_ROW.test(line)) {
      const cells = splitTableRow(line);
      if (cells.length !== 3) continue;
      const id = cells[0];
      rows.requirements.push({
        id,
        text: plainSrsText(cells[1]),
        owned: Boolean(
          code && (id.startsWith(`${code}-`) || id.startsWith(`${code}.`)),
        ),
      });
    } else if (EXAMPLE_ROW.test(line)) {
      const cells = splitTableRow(line);
      if (cells.length !== 5) continue;
      const [id, refCell, situation, action, result] = cells;
      const refs = refCell.split(ID_LIST);
      if (!refs.every((ref) => RULE_ID.test(ref))) continue;
      rows.examples.push({
        id,
        refs,
        situation: plainSrsText(situation),
        action: plainSrsText(action),
        result: plainSrsText(result),
      });
    }
  }

  return rows;
}

function pair(ko: string, en: string | undefined): I18nText {
  return { ko, en: en || ko };
}

/**
 * Requirements and examples of every page, both languages. A requirement
 * comes from the page that owns it; an ID no page owns comes from the first
 * page that lists it with wording.
 */
export function buildSrsIndex(pages: SrsPageSource[]): SrsIndex {
  const owned: Record<string, SrsRequirement> = {};
  const fallback: Record<string, SrsRequirement> = {};
  const examples: Record<string, SrsExample> = {};

  for (const { page, ko, en } of pages) {
    const koRows = parseSrsPage(ko);
    const enRows = en ? parseSrsPage(en) : undefined;
    const enText = new Map(enRows?.requirements.map((r) => [r.id, r.text]));
    const enExamples = new Map(enRows?.examples.map((e) => [e.id, e]));

    for (const row of koRows.requirements) {
      const target = row.owned ? owned : fallback;
      if (target[row.id]) continue;
      target[row.id] = {
        id: row.id,
        page,
        text: pair(row.text, enText.get(row.id)),
      };
    }

    for (const row of koRows.examples) {
      const key = `${page}#${row.id}`;
      if (examples[key]) continue;
      const enRow = enExamples.get(row.id);
      examples[key] = {
        id: row.id,
        page,
        refs: row.refs,
        situation: pair(row.situation, enRow?.situation),
        action: pair(row.action, enRow?.action),
        result: pair(row.result, enRow?.result),
      };
    }
  }

  return { requirements: { ...fallback, ...owned }, examples };
}
