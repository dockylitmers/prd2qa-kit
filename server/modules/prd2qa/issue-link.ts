export const ISSUE_TOOLS = ['github', 'jira', 'linear', 'link'] as const;
export type IssueTool = (typeof ISSUE_TOOLS)[number];

/** An issue in a tracker, read from its address. Its status is not synced. */
export type IssueLink = {
  tool: IssueTool;
  /** What the board shows: `my-app#123`, `ABC-12`, or the site's host. */
  key: string;
  url: string;
};

export const MAX_ISSUE_URL_LENGTH = 500;

const GITHUB_PATH = /^\/[^/]+\/([^/]+)\/(?:issues|pull)\/(\d+)(?:[/?#]|$)/;
const JIRA_PATH = /^\/browse\/([A-Z][A-Z0-9_]*-\d+)(?:[/?#]|$)/i;
const LINEAR_PATH = /^\/[^/]+\/issue\/([A-Z][A-Z0-9]*-\d+)(?:[/?#]|$)/i;
const ISSUE_KEY = /^[A-Z][A-Z0-9_]*-\d+$/i;

/**
 * Reads an issue address: GitHub issues and pull requests, Jira
 * (`*.atlassian.net/browse/KEY-1`, or a board with `selectedIssue`) and
 * Linear (`linear.app/<team>/issue/KEY-1`). Any other web address is a plain
 * link. Null when it is not an http(s) address.
 */
export function parseIssueLink(input: string): IssueLink | null {
  const url = input.trim();
  if (!url || url.length > MAX_ISSUE_URL_LENGTH) return null;

  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return null;
  }

  const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
  const path = parsed.pathname;

  if (host === 'github.com') {
    const match = GITHUB_PATH.exec(path);
    if (match) {
      return { tool: 'github', key: `${match[1]}#${match[2]}`, url };
    }
  }

  if (host.endsWith('.atlassian.net')) {
    const fromPath = JIRA_PATH.exec(path)?.[1];
    const fromQuery = parsed.searchParams.get('selectedIssue') ?? '';
    const key = fromPath ?? (ISSUE_KEY.test(fromQuery) ? fromQuery : undefined);
    if (key) {
      return { tool: 'jira', key: key.toUpperCase(), url };
    }
  }

  if (host === 'linear.app') {
    const match = LINEAR_PATH.exec(path);
    if (match) {
      return { tool: 'linear', key: match[1].toUpperCase(), url };
    }
  }

  return { tool: 'link', key: host, url };
}

/** Reads issue links kept in a JSON column, dropping anything malformed. */
export function readIssueLinks(value: unknown): IssueLink[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    const link = readIssueLink(item);
    return link ? [link] : [];
  });
}

export function readIssueLink(value: unknown): IssueLink | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return null;
  }
  const { tool, key, url } = value as Record<string, unknown>;
  if (
    typeof tool !== 'string' ||
    !(ISSUE_TOOLS as readonly string[]).includes(tool) ||
    typeof key !== 'string' ||
    typeof url !== 'string'
  ) {
    return null;
  }
  return { tool: tool as IssueTool, key, url };
}
