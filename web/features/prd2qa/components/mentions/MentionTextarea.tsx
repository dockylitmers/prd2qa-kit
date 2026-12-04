"use client";

import {
  type ComponentProps,
  type KeyboardEvent,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";

import { usePrd2qa } from "@/features/prd2qa/components/Prd2qaProvider";
import { PostTypeBadge } from "@/features/prd2qa/components/posts/PostBadges";
import {
  useAllPosts,
  useMentionable,
} from "@/features/prd2qa/hooks/usePrd2qaBoard";
import { caretPosition } from "@/features/prd2qa/lib/caret-position";
import {
  findTrigger,
  insertMention,
  type MentionablePost,
  type MentionTrigger,
  matchPeople,
  matchPosts,
  type PersonSuggestion,
} from "@/features/prd2qa/lib/mentions";
import { cn } from "@/lib/utils";

const POPUP_WIDTH = 320;
// Space between the line and the list, and kept free at the window's edge.
const GAP = 4;
const EDGE = 8;

type Suggestion =
  | (PersonSuggestion & { key: string })
  | { kind: "post"; key: string; post: MentionablePost };

export type MentionTextareaProps = Omit<
  ComponentProps<"textarea">,
  "value" | "onChange"
> & {
  value: string;
  onChange: (value: string) => void;
  /** A person was put in from the list, by ID. */
  onMention?: (personId: string) => void;
  /** The post being written in, left out of the `#` list. */
  postCode?: string;
};

/**
 * A text box that offers people after `@` and posts after `#`, like GitHub
 * and Slack: the list opens under the `@`, narrows as you type, ↑↓ moves,
 * Tab or Enter puts `@name ` or `#PS-12 ` in, Esc closes it.
 */
export function MentionTextarea({
  value,
  onChange,
  onMention,
  postCode,
  className,
  onFocus,
  onBlur,
  onKeyDown,
  ...textareaProps
}: MentionTextareaProps) {
  const { text } = usePrd2qa();
  const listId = useId();
  const ref = useRef<HTMLTextAreaElement>(null);
  const caretAfterInsert = useRef<number | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  // Set between compositionstart and compositionend: a letter is being put
  // together. Chrome sends the next keydown before compositionend, Safari
  // and iOS after it (keyCode 229, isComposing false).
  const isComposing = useRef(false);
  // A Tab pressed during a composition (Chrome order) picks once it ends.
  const pickAfterComposing = useRef(false);
  const [isUsed, setIsUsed] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const [caret, setCaret] = useState(0);
  const [active, setActive] = useState(0);
  const [dismissedAt, setDismissedAt] = useState<number | null>(null);
  const [place, setPlace] = useState<{ top: number; left: number } | null>(
    null,
  );
  const people = useMentionable(isUsed);
  const posts = useAllPosts(isUsed);

  const suggestionsFor = (at: MentionTrigger | null): Suggestion[] => {
    if (!at) return [];
    if (at.char === "#") {
      return matchPosts(posts.data ?? [], at.query, postCode).map((post) => ({
        kind: "post",
        key: post.code,
        post,
      }));
    }
    return matchPeople(people.data ?? [], at.query).map((option) => ({
      ...option,
      key: option.kind === "all" ? "all" : option.person.id,
    }));
  };
  const trigger = isFocused ? findTrigger(value, caret) : null;
  const suggestions = suggestionsFor(trigger);
  const isOpen =
    trigger !== null && trigger.start !== dismissedAt && suggestions.length > 0;
  const activeIndex = Math.min(active, suggestions.length - 1);

  // A new trigger starts at the top of its list.
  const [triggerKey, setTriggerKey] = useState<string | null>(null);
  const nextTriggerKey = trigger ? `${trigger.char}${trigger.start}` : null;
  if (nextTriggerKey !== triggerKey) {
    setTriggerKey(nextTriggerKey);
    setActive(0);
    if (nextTriggerKey === null) setDismissedAt(null);
  }

  // The list floats over the page (a list or table around the box may clip
  // its overflow): under the `@` or `#`, or above it when there is no room
  // below, kept inside the window, and following the box as the page scrolls.
  const openAt = isOpen && trigger ? trigger.start : null;
  const shownCount = isOpen ? suggestions.length : 0;
  useLayoutEffect(() => {
    if (openAt === null || shownCount === 0) {
      setPlace(null);
      return;
    }
    const update = () => {
      const textarea = ref.current;
      if (!textarea) return;
      const box = textarea.getBoundingClientRect();
      const at = caretPosition(textarea, openAt);
      const lineTop = box.top + at.top;
      const below = lineTop + at.height + GAP;
      const height = listRef.current?.offsetHeight ?? 0;
      const width = listRef.current?.offsetWidth ?? POPUP_WIDTH;
      const fitsBelow = below + height <= window.innerHeight - EDGE;
      const fitsAbove = lineTop - GAP - height >= EDGE;
      const top = fitsBelow || !fitsAbove ? below : lineTop - GAP - height;
      const left = Math.max(
        EDGE,
        Math.min(box.left + at.left, window.innerWidth - width - EDGE),
      );
      setPlace((current) =>
        current?.top === top && current.left === left ? current : { top, left },
      );
    };
    update();
    window.addEventListener("scroll", update, true);
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update, true);
      window.removeEventListener("resize", update);
    };
  }, [openAt, shownCount]);

  // The caret goes after what was put in once the new text is drawn.
  useLayoutEffect(() => {
    const position = caretAfterInsert.current;
    if (position === null || !ref.current) return;
    caretAfterInsert.current = null;
    ref.current.setSelectionRange(position, position);
  });

  const pick = (suggestion: Suggestion, at: MentionTrigger) => {
    const textarea = ref.current;
    const current = textarea?.value ?? value;
    const end = textarea?.selectionStart ?? caret;
    const token =
      suggestion.kind === "all"
        ? text.mention.all
        : suggestion.kind === "person"
          ? suggestion.person.name
          : suggestion.post.code;
    const next = insertMention(current, at, end, token);
    caretAfterInsert.current = next.caret;
    setCaret(next.caret);
    onChange(next.value);
    if (suggestion.kind === "person") onMention?.(suggestion.person.id);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    onKeyDown?.(event);
    if (!isOpen || !trigger || event.defaultPrevented) return;
    // A key that finishes a Korean letter belongs to the IME, in either
    // order: Enter only finishes it. Tab would leave the box, so it stays;
    // in Chrome it picks once the letter is done, in Safari press it again.
    if (
      isComposing.current ||
      event.nativeEvent.isComposing ||
      event.keyCode === 229
    ) {
      if (event.key === "Tab") {
        event.preventDefault();
        pickAfterComposing.current = isComposing.current;
      }
      return;
    }
    pickAfterComposing.current = false;
    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();
        setActive((activeIndex + 1) % suggestions.length);
        break;
      case "ArrowUp":
        event.preventDefault();
        setActive((activeIndex - 1 + suggestions.length) % suggestions.length);
        break;
      case "Enter":
      case "Tab": {
        const suggestion = suggestions[activeIndex];
        if (!suggestion) return;
        event.preventDefault();
        pick(suggestion, trigger);
        break;
      }
      case "Escape":
        event.preventDefault();
        event.stopPropagation();
        setDismissedAt(trigger.start);
        break;
      default:
    }
  };

  const handleCompositionEnd = () => {
    isComposing.current = false;
    if (!pickAfterComposing.current) return;
    pickAfterComposing.current = false;
    // The finished letter reaches the value after this event.
    window.setTimeout(() => {
      const textarea = ref.current;
      if (!textarea) return;
      const at = findTrigger(textarea.value, textarea.selectionStart);
      const first = suggestionsFor(at)[0];
      if (at && first) pick(first, at);
    });
  };

  const optionId = (index: number) => `${listId}-${index}`;

  return (
    <div className="relative flex min-w-0 flex-col">
      <textarea
        {...textareaProps}
        ref={ref}
        value={value}
        aria-autocomplete="list"
        aria-controls={isOpen ? listId : undefined}
        aria-activedescendant={isOpen ? optionId(activeIndex) : undefined}
        onChange={(event) => {
          onChange(event.target.value);
          setCaret(event.target.selectionStart);
        }}
        onSelect={(event) => setCaret(event.currentTarget.selectionStart)}
        onFocus={(event) => {
          setIsUsed(true);
          setIsFocused(true);
          onFocus?.(event);
        }}
        onBlur={(event) => {
          setIsFocused(false);
          pickAfterComposing.current = false;
          onBlur?.(event);
        }}
        onKeyDown={handleKeyDown}
        onCompositionStart={() => {
          isComposing.current = true;
        }}
        onCompositionEnd={handleCompositionEnd}
        className={className}
      />
      {isOpen && trigger
        ? createPortal(
            <div
              ref={listRef}
              id={listId}
              role="listbox"
              aria-label={
                trigger.char === "@" ? text.mention.people : text.mention.posts
              }
              style={
                place
                  ? { top: place.top, left: place.left }
                  : { top: 0, left: 0, visibility: "hidden" }
              }
              className="fixed z-50 flex max-h-[min(50vh,360px)] w-[320px] max-w-[calc(100vw-16px)] flex-col overflow-y-auto rounded-lg border border-[#D9D6CE] bg-white py-1 text-sm font-normal text-[#1C1B19] shadow-lg"
            >
              {suggestions.map((suggestion, index) => (
                <div
                  key={suggestion.key}
                  id={optionId(index)}
                  role="option"
                  aria-selected={index === activeIndex}
                  tabIndex={-1}
                  onMouseDown={(event) => event.preventDefault()}
                  onMouseMove={() => {
                    if (index !== activeIndex) setActive(index);
                  }}
                  onClick={() => pick(suggestion, trigger)}
                  onKeyDown={() => undefined}
                  className={cn(
                    "flex min-h-9 cursor-pointer items-center gap-2 px-3 py-1.5",
                    index === activeIndex && "bg-[#EEF2FC]",
                  )}
                >
                  <SuggestionRow suggestion={suggestion} />
                </div>
              ))}
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}

function SuggestionRow({ suggestion }: { suggestion: Suggestion }) {
  const { text } = usePrd2qa();
  if (suggestion.kind === "all") {
    return (
      <>
        <span className="font-semibold">{text.mention.all}</span>
        <span className="truncate text-[#6B6862]">
          {text.mention.allDetail}
        </span>
      </>
    );
  }
  if (suggestion.kind === "person") {
    const { person } = suggestion;
    return (
      <>
        <span className="font-semibold">{person.name}</span>
        <span className="min-w-0 truncate text-[#6B6862]">{person.handle}</span>
        <span className="ml-auto flex-none rounded bg-[#F2F0EA] px-1.5 text-xs text-[#3A3935]">
          {text.mention.roles[person.role]}
        </span>
      </>
    );
  }
  const { post } = suggestion;
  return (
    <>
      <code className="flex-none font-mono text-[13px] font-medium">
        #{post.code}
      </code>
      <span className="min-w-0 flex-1 truncate">{post.title}</span>
      <PostTypeBadge type={post.type} />
    </>
  );
}
