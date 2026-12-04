"use client";

import { ChevronRight } from "lucide-react";
import { useState } from "react";

import {
  TcTable,
  type TcTableProps,
} from "@/features/prd2qa/components/detail/TcTable";
import { OutOfScopeTag } from "@/features/prd2qa/components/OutOfScopeTag";
import { usePrd2qa } from "@/features/prd2qa/components/Prd2qaProvider";
import type { RequirementTopicModel } from "@/features/prd2qa/types/view";
import { cn } from "@/lib/utils";

type Props = Pick<
  TcTableProps,
  "checks" | "isBusy" | "onMark" | "onDiscuss"
> & {
  topics: RequirementTopicModel[];
};

/**
 * Requirements by topic, all folded at first; wording comes from the SRS.
 * An open topic shows its requirements, then the TCs that check them.
 */
export function RequirementTopics({
  topics,
  checks,
  isBusy,
  onMark,
  onDiscuss,
}: Props) {
  const { text } = usePrd2qa();
  const [open, setOpen] = useState<Set<number>>(new Set());

  const toggle = (index: number) =>
    setOpen((current) => {
      const next = new Set(current);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });

  return (
    <section aria-labelledby="req-h" className="flex flex-col gap-2.5">
      <h2 id="req-h" className="text-lg font-bold">
        {text.detail.requirements}
      </h2>
      {topics.length === 0 ? (
        <p className="text-[#4D4B46]">{text.detail.noRequirements}</p>
      ) : null}
      {topics.map((topic, index) => {
        const isOpen = open.has(index);
        const panelId = `req-topic-${index}`;
        const name = topic.isOther ? text.detail.otherTcs : topic.name;
        return (
          <div
            key={topic.isOther ? "other-tcs" : topic.name}
            className="overflow-hidden rounded-[10px] border border-[#E3E1DA] bg-white"
          >
            <button
              type="button"
              aria-expanded={isOpen}
              aria-controls={panelId}
              onClick={() => toggle(index)}
              className="flex min-h-[52px] w-full items-center gap-3 px-4 py-2.5 text-left"
            >
              <ChevronRight
                aria-hidden
                className={cn("size-4 flex-none", isOpen && "rotate-90")}
              />
              <span className="font-semibold">{name}</span>
              <span className="rounded-full bg-[#EFEDE7] px-2 text-[12.5px] text-[#3A3935]">
                {topic.isOther ? topic.tcs.length : topic.items.length}
              </span>
            </button>
            {isOpen ? (
              <div id={panelId} className="flex flex-col gap-3.5 pb-4">
                {topic.items.length > 0 ? (
                  <ul className="flex flex-col gap-2.5 pr-4 pl-11">
                    {topic.items.map((item, itemIndex) => (
                      <li
                        key={item.kind === "req" ? item.id : `oos-${itemIndex}`}
                        className="flex flex-wrap items-baseline gap-x-3 gap-y-1"
                      >
                        {item.kind === "req" ? (
                          <>
                            <code className="flex-none rounded bg-[#F2F0EA] px-1.5 py-px font-mono text-[13px]">
                              {item.id}
                            </code>
                            <span className="flex-[1_1_360px] text-[#2C2B28]">
                              {item.text ?? (
                                <span className="text-[#9C1C22]">
                                  {text.detail.notInSrs}
                                </span>
                              )}
                            </span>
                          </>
                        ) : (
                          <>
                            <OutOfScopeTag />
                            <span className="flex-[1_1_360px] text-[#4D4B46]">
                              {item.text}
                            </span>
                          </>
                        )}
                      </li>
                    ))}
                  </ul>
                ) : null}
                {topic.tcs.length > 0 ? (
                  <div className="px-4">
                    <TcTable
                      label={`${name} TC`}
                      tcs={topic.tcs}
                      checks={checks}
                      isBusy={isBusy}
                      onMark={onMark}
                      onDiscuss={onDiscuss}
                    />
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
        );
      })}
    </section>
  );
}
