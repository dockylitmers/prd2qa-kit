import Link from "next/link";

import { OutOfScopeTag } from "@/features/prd2qa/components/OutOfScopeTag";
import { PrdStories } from "@/features/prd2qa/components/PrdStories";
import { prd2qaPaths } from "@/features/prd2qa/lib/routes";
import type { Prd2qaText } from "@/features/prd2qa/lib/text";
import type { StoryRecord } from "@/features/prd2qa/types/api";
import type { Initial, PrdModel } from "@/features/prd2qa/types/view";
import { cn } from "@/lib/utils";

const CELL = "px-2 py-3.5 first:pl-[18px] last:pr-[18px]";

export type PrdViewProps = {
  prd: PrdModel;
  text: Prd2qaText;
  initialStories?: Initial<StoryRecord[]>;
};

/** The PRD as written in docs/prd2qa/prd.yaml; out-of-scope rows stay in the table. */
export function PrdView({ prd, text, initialStories }: PrdViewProps) {
  return (
    <div className="mx-auto flex max-w-[1360px] flex-col gap-[22px] px-4 pt-6 pb-14 sm:px-6">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <h1 className="text-[26px] font-bold tracking-tight">{text.prd}</h1>
        {prd.version ? (
          <span className="ml-auto inline-flex min-h-10 items-center rounded-lg border border-[#C9C5BC] bg-white px-3.5 py-1.5">
            {text.prdPage.version(prd.version)}
          </span>
        ) : null}
      </div>

      <section
        aria-labelledby="prd-overview"
        className="flex flex-col gap-3 rounded-xl border border-[#E3E1DA] bg-white px-[22px] py-5"
      >
        <h2 id="prd-overview" className="text-lg font-bold">
          {text.prdPage.overview}
        </h2>
        <dl className="grid gap-x-5 gap-y-2.5 sm:grid-cols-[140px_minmax(0,1fr)]">
          {prd.overview.map((row) => (
            <div key={row.label} className="contents">
              <dt className="font-semibold text-[#4D4B46]">{row.label}</dt>
              <dd className="mb-2 sm:mb-0">{row.text}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section
        aria-labelledby="prd-story"
        className="flex flex-col gap-3.5 rounded-xl border border-[#E3E1DA] bg-white px-[22px] py-5"
      >
        <h2 id="prd-story" className="text-lg font-bold">
          {text.prdPage.story}
        </h2>
        <blockquote className="rounded-r-lg border-l-4 border-[#1C1B19] bg-[#F7F6F2] px-[18px] py-3.5 text-[15px]">
          {prd.story}
        </blockquote>
        {prd.stories ? (
          <PrdStories
            area={prd.stories.area}
            base={prd.stories.base}
            initialStories={initialStories}
          />
        ) : null}
      </section>

      <section aria-labelledby="prd-features" className="flex flex-col gap-2.5">
        <h2 id="prd-features" className="text-lg font-bold">
          {text.prdPage.features}
        </h2>
        <div className="relative overflow-x-auto rounded-xl border border-[#E3E1DA] bg-white">
          <table className="w-full min-w-[1120px] table-fixed border-collapse text-left">
            <colgroup>
              <col className="w-[132px]" />
              <col className="w-[216px]" />
              <col />
              <col className="w-[38%]" />
              <col className="w-[206px]" />
            </colgroup>
            <thead>
              <tr className="bg-[#F7F6F2] text-[13px] text-[#4D4B46]">
                {text.prdPage.head.map((head) => (
                  <th
                    key={head}
                    scope="col"
                    className={`${CELL} py-2.5 font-semibold`}
                  >
                    {head}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {prd.features.map((feature) => (
                <tr
                  key={feature.isOos ? `oos-${feature.name}` : feature.id}
                  className={cn(
                    "border-t border-[#ECEAE4] align-top",
                    feature.isOos ? "bg-[#FBFAF7]" : "bg-white",
                  )}
                >
                  <td className={CELL}>
                    {feature.isOos ? (
                      <OutOfScopeTag />
                    ) : (
                      <code className="font-mono text-[13px] font-medium">
                        {feature.id}
                      </code>
                    )}
                  </td>
                  <th
                    scope="row"
                    className={cn(
                      CELL,
                      "font-semibold",
                      feature.isOos && "text-[#4D4B46]",
                    )}
                  >
                    {feature.name}
                  </th>
                  <td className={`${CELL} text-[#2C2B28]`}>{feature.value}</td>
                  <td className={CELL}>
                    {feature.isOos ? null : (
                      <ul className="flex list-disc flex-col gap-1 pl-[18px] text-[#2C2B28]">
                        {feature.specs.map((spec) => (
                          <li key={spec}>{spec}</li>
                        ))}
                      </ul>
                    )}
                  </td>
                  <td className={CELL}>
                    {feature.isOos ? null : (
                      <span className="flex flex-wrap gap-1.5">
                        {feature.screens.map((screen) => (
                          <Link
                            key={screen.id}
                            href={prd2qaPaths.screen(screen.id)}
                            className="inline-flex min-h-[30px] items-center rounded-md border border-[#C9C5BC] bg-white px-2.5 py-0.5 text-[13px] text-[#1C1B19] no-underline hover:bg-[#FAF9F6]"
                          >
                            {screen.name}
                          </Link>
                        ))}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
