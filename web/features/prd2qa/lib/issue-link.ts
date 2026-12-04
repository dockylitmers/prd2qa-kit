import type { IssueLink } from "@/features/prd2qa/types/api";

const GITHUB =
  /^https?:\/\/(?:www\.)?github\.com\/[^/]+\/[^/]+\/(?:issues|pull)\/(\d+)/i;
const JIRA =
  /^https?:\/\/[^/]+\.atlassian\.net\/browse\/([A-Za-z][A-Za-z0-9]*-\d+)/i;
const LINEAR =
  /^https?:\/\/linear\.app\/[^/]+\/issue\/([A-Za-z][A-Za-z0-9]*-\d+)/i;
const WEB_URL = /^https?:\/\/[^\s/]+\.[^\s]+$/i;
const LINK_KEY_LENGTH = 32;

/**
 * Names an issue from its address: GitHub issue or pull request numbers,
 * Jira and Linear keys; any other web address stays a plain link. Status is
 * never synced, only linked.
 */
export function parseIssueLink(input: string): IssueLink | null {
  const url = input.trim();
  if (!url) return null;

  const github = GITHUB.exec(url);
  if (github) return { tool: "github", key: `#${github[1]}`, url };
  const jira = JIRA.exec(url);
  if (jira) return { tool: "jira", key: jira[1].toUpperCase(), url };
  const linear = LINEAR.exec(url);
  if (linear) return { tool: "linear", key: linear[1].toUpperCase(), url };
  if (WEB_URL.test(url)) {
    return {
      tool: "link",
      key: url.replace(/^https?:\/\//i, "").slice(0, LINK_KEY_LENGTH),
      url,
    };
  }
  return null;
}
