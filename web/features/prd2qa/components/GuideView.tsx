import Markdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";

import type { Prd2qaText } from "@/features/prd2qa/lib/text";

const CELL = "px-2 first:pl-[18px] last:pr-[18px]";

/**
 * The public origin the board is served from (NEXT_PUBLIC_PRD2QA_PUBLIC_ORIGIN,
 * e.g. https://app.example.com), so guide links to it stay in this tab.
 */
const PUBLIC_ORIGIN = (process.env.NEXT_PUBLIC_PRD2QA_PUBLIC_ORIGIN ?? "")
  .trim()
  .replace(/\/+$/, "")
  .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The board itself, on this host or on its public origin. */
const BOARD_LINK = new RegExp(
  `^(?:${PUBLIC_ORIGIN})?/prd2qa(?:[/?#]|$)`,
);

/** A web address outside the board, which opens in a new tab. */
export function isExternalLink(href: string | undefined) {
  return !!href && /^https?:\/\//.test(href) && !BOARD_LINK.test(href);
}

// No raw HTML: the guide is plain Markdown with GFM tables.
const components: Components = {
  h1: ({ children }) => (
    <h1 className="text-[26px] font-bold tracking-tight">{children}</h1>
  ),
  h2: ({ children }) => (
    <h2 className="mt-3 border-t border-[#E3E1DA] pt-5 text-lg font-bold">
      {children}
    </h2>
  ),
  h3: ({ children }) => <h3 className="font-bold">{children}</h3>,
  p: ({ children }) => <p>{children}</p>,
  strong: ({ children }) => (
    <strong className="font-semibold">{children}</strong>
  ),
  ul: ({ children }) => (
    <ul className="flex list-disc flex-col gap-1 pl-[18px]">{children}</ul>
  ),
  ol: ({ children }) => (
    <ol className="flex list-decimal flex-col gap-1 pl-[22px]">{children}</ol>
  ),
  li: ({ children }) => <li className="[&>ul]:mt-1">{children}</li>,
  code: ({ children }) => (
    <code className="rounded bg-[#EFEDE7] px-1 py-0.5 font-mono text-[13px] [overflow-wrap:anywhere]">
      {children}
    </code>
  ),
  a: ({ href, children }) => {
    const isExternal = isExternalLink(href);
    return (
      <a
        href={href}
        target={isExternal ? "_blank" : undefined}
        rel={isExternal ? "noopener noreferrer" : undefined}
        className="text-[#2347B8] underline underline-offset-2 [overflow-wrap:anywhere]"
      >
        {children}
      </a>
    );
  },
  table: ({ children }) => (
    <div className="overflow-x-auto rounded-xl border border-[#E3E1DA] bg-white">
      <table className="w-full min-w-[560px] border-collapse text-left">
        {children}
      </table>
    </div>
  ),
  thead: ({ children }) => (
    <thead className="bg-[#F7F6F2] text-[13px] text-[#4D4B46]">
      {children}
    </thead>
  ),
  th: ({ children }) => (
    <th scope="col" className={`${CELL} py-2.5 font-semibold`}>
      {children}
    </th>
  ),
  td: ({ children }) => (
    <td
      className={`${CELL} border-t border-[#ECEAE4] py-3 align-top text-[#2C2B28]`}
    >
      {children}
    </td>
  ),
};

export type GuideViewProps = {
  /** docs/prd2qa/guide.<lang>.md; null when the board has no guide. */
  markdown: string | null;
  text: Prd2qaText;
};

/** The board guide for every role, as written in docs/prd2qa. */
export function GuideView({ markdown, text }: GuideViewProps) {
  return (
    <div className="mx-auto max-w-[1360px] px-4 pt-6 pb-14 sm:px-6">
      {markdown ? (
        <article className="flex flex-col gap-3">
          <Markdown remarkPlugins={[remarkGfm]} components={components}>
            {markdown}
          </Markdown>
        </article>
      ) : (
        <div className="flex flex-col gap-3">
          <h1 className="text-[26px] font-bold tracking-tight">{text.guide}</h1>
          <p className="text-[#4D4B46]">{text.guidePage.empty}</p>
        </div>
      )}
    </div>
  );
}
