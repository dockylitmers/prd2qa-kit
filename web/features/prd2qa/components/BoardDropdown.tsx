"use client";

import { Check } from "lucide-react";
import {
  type KeyboardEvent,
  type ReactNode,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";

import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { usePrd2qa } from "@/features/prd2qa/components/Prd2qaProvider";
import { cn } from "@/lib/utils";

/** From this many choices on, the panel has a filter box. */
export const SEARCH_FROM = 8;

export type DropdownOption<T extends string> = {
  value: T;
  /** Shown in the button once picked, and what the filter looks in. */
  label: string;
  /** A richer row than the label, in the panel. */
  content?: ReactNode;
  icon?: ReactNode;
  count?: number;
  /** More words the filter finds the option by. */
  keywords?: string;
  disabled?: boolean;
  /** Options with a group are listed under its heading. */
  group?: string;
};

type BaseProps<T extends string> = {
  /**
   * What is picked, e.g. 종류. The button shows it while nothing is picked
   * and always names the button for screen readers.
   */
  label: string;
  options: DropdownOption<T>[];
  /** The panel's heading; the label when left out. */
  title?: string;
  /**
   * The choice that means nothing is picked, such as 선택 안 함 or a
   * filter's 전체: with it picked the button shows the label.
   */
  emptyValue?: T;
  /** Replaces the picked value shown in the button. */
  valueText?: string;
  disabled?: boolean;
  align?: "start" | "end";
  /** Under the options, e.g. who changed it last. */
  footer?: ReactNode;
  /** A filter box; on by default from eight options. */
  isSearchable?: boolean;
  /** Before the label in the button. */
  buttonIcon?: ReactNode;
  /** The button's name when its text alone is not enough, e.g. per row. */
  buttonLabel?: string;
  onOpenChange?: (open: boolean) => void;
  className?: string;
};

type SingleProps<T extends string> = BaseProps<T> & {
  isMultiple?: false;
  value: T | null;
  onChange: (value: T) => void;
};

type MultipleProps<T extends string> = BaseProps<T> & {
  /** Each pick turns an option on or off; the panel stays open. */
  isMultiple: true;
  value: T[];
  onChange: (value: T[]) => void;
};

export type BoardDropdownProps<T extends string> =
  | SingleProps<T>
  | MultipleProps<T>;

/**
 * The button's text and its name for screen readers:
 * - a value picked shows just that value: `버그 ▾`;
 * - nothing picked, or the empty choice, shows the label: `종류 ▾`;
 * - several picked show the label and how many: `화면요소 2 ▾`.
 * The name always starts with the label and says what is picked.
 */
export function dropdownButtonText({
  label,
  pickedLabels,
  isEmpty,
  valueText,
}: {
  label: string;
  /** The labels of the picked options, empty choice included. */
  pickedLabels: string[];
  isEmpty: boolean;
  valueText?: string;
}): { shown: string; name: string } {
  const picked = valueText ?? pickedLabels.join(", ");
  const name = picked ? `${label}: ${picked}` : label;
  if (isEmpty || !picked) return { shown: label, name };
  if (valueText === undefined && pickedLabels.length > 1) {
    const shown = `${label} ${pickedLabels.length}`;
    return { shown, name: `${shown}: ${picked}` };
  }
  return { shown: picked, name };
}

/**
 * The board's one dropdown, like GitHub's "Labels ▾": a plain `value ▾`
 * button that opens a panel of choices, the picked ones checked. The
 * panel answers ↑↓, Home/End, Enter and Esc.
 */
export function BoardDropdown<T extends string>(props: BoardDropdownProps<T>) {
  const {
    label,
    options,
    title = label,
    emptyValue,
    valueText,
    disabled = false,
    align = "start",
    footer,
    isSearchable = options.length >= SEARCH_FROM,
    buttonIcon,
    buttonLabel,
    onOpenChange,
    className,
  } = props;
  const { text } = usePrd2qa();
  const listId = useId();
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const picked = props.isMultiple
    ? props.value
    : props.value === null
      ? []
      : [props.value];
  const isPicked = (value: T) => picked.includes(value);
  const q = query.trim().toLowerCase();
  const shown = q
    ? options.filter((option) =>
        `${option.label} ${option.keywords ?? ""}`.toLowerCase().includes(q),
      )
    : options;
  const pickedLabels = options
    .filter((option) => isPicked(option.value))
    .map((option) => option.label);
  const button = dropdownButtonText({
    label,
    pickedLabels,
    isEmpty:
      picked.length === 0 ||
      (emptyValue !== undefined && picked.every((v) => v === emptyValue)),
    valueText,
  });

  const optionId = (index: number) => `${listId}-${index}`;

  const handleOpenChange = (open: boolean) => {
    setIsOpen(open);
    onOpenChange?.(open);
    setQuery("");
    if (open) {
      const first = options.findIndex((option) => isPicked(option.value));
      setActive(Math.max(first, 0));
    }
  };

  const choose = (option: DropdownOption<T>) => {
    if (option.disabled) return;
    if (props.isMultiple) {
      props.onChange(
        isPicked(option.value)
          ? props.value.filter((value) => value !== option.value)
          : [...props.value, option.value],
      );
      return;
    }
    handleOpenChange(false);
    if (option.value !== props.value) props.onChange(option.value);
  };

  const move = (from: number, step: number) => {
    if (shown.length === 0) return;
    let next = from;
    for (let tries = 0; tries < shown.length; tries++) {
      next = (next + step + shown.length) % shown.length;
      if (!shown[next]?.disabled) break;
    }
    setActive(next);
  };

  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.nativeEvent.isComposing) return;
    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();
        move(active, 1);
        break;
      case "ArrowUp":
        event.preventDefault();
        move(active, -1);
        break;
      case "Home":
        event.preventDefault();
        move(-1, 1);
        break;
      case "End":
        event.preventDefault();
        move(shown.length, -1);
        break;
      case "Enter": {
        event.preventDefault();
        const option = shown[active];
        if (option) choose(option);
        break;
      }
      default:
    }
  };

  // Keeps the row the keys moved to in sight.
  useEffect(() => {
    if (!isOpen) return;
    const row = document.getElementById(`${listId}-${active}`);
    row?.scrollIntoView?.({ block: "nearest" });
  }, [active, isOpen, listId]);

  const activeId = shown[active] ? optionId(active) : undefined;

  return (
    <Popover open={isOpen} onOpenChange={handleOpenChange}>
      <PopoverTrigger
        disabled={disabled}
        aria-haspopup="listbox"
        aria-label={buttonLabel ?? button.name}
        className={cn(
          "inline-flex min-h-10 max-w-full items-center gap-1 rounded-md px-2 text-left text-[#4D4B46] hover:bg-[#F2F1EC] hover:text-[#1C1B19] disabled:cursor-default disabled:opacity-60 disabled:hover:bg-transparent aria-expanded:bg-[#F2F1EC] aria-expanded:text-[#1C1B19]",
          className,
        )}
      >
        {buttonIcon}
        <span className="min-w-0 truncate font-medium">{button.shown}</span>
        <svg
          aria-hidden="true"
          viewBox="0 0 16 16"
          className="size-4 flex-none fill-current"
        >
          <path d="M4 6h8l-4 4.5z" />
        </svg>
      </PopoverTrigger>
      <PopoverContent
        align={align}
        className="flex w-[300px] max-w-[calc(100vw-32px)] flex-col rounded-xl border border-[#D9D6CE] bg-white p-0 text-sm text-[#1C1B19] shadow-lg"
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          // On a touch screen the filter box would pull up the keyboard
          // over the list, so the list itself takes the focus there.
          const isTouch = window.matchMedia?.("(pointer: coarse)").matches;
          ((isTouch ? null : searchRef.current) ?? listRef.current)?.focus();
        }}
      >
        <div className="border-b border-[#ECEAE4] px-3 py-2 text-[13px] font-semibold">
          {title}
        </div>
        {isSearchable ? (
          <div className="border-b border-[#ECEAE4] p-2">
            <input
              ref={searchRef}
              type="text"
              role="combobox"
              aria-expanded
              aria-controls={listId}
              aria-activedescendant={activeId}
              aria-autocomplete="list"
              aria-label={`${label} ${text.dropdown.search}`}
              placeholder={text.dropdown.search}
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setActive(0);
              }}
              onKeyDown={handleKeyDown}
              className="h-9 w-full rounded-md border border-[#C9C5BC] px-2.5 outline-none focus:border-[#2347B8]"
            />
          </div>
        ) : null}
        <div
          ref={listRef}
          id={listId}
          role="listbox"
          aria-label={label}
          aria-multiselectable={props.isMultiple || undefined}
          aria-activedescendant={isSearchable ? undefined : activeId}
          tabIndex={isSearchable ? -1 : 0}
          onKeyDown={isSearchable ? undefined : handleKeyDown}
          className="max-h-[min(60vh,420px)] overflow-y-auto py-1 outline-none"
        >
          {shown.length === 0 ? (
            <div className="px-3 py-2 text-[#6B6862]">
              {text.dropdown.noMatch}
            </div>
          ) : null}
          {shown.map((option, index) => {
            const heading =
              option.group && option.group !== shown[index - 1]?.group
                ? option.group
                : null;
            return (
              <div key={option.value} role="presentation">
                {heading ? (
                  <span
                    role="presentation"
                    className="mt-1 block border-t border-[#ECEAE4] px-3 pt-2 pb-1 text-xs font-semibold text-[#6B6862]"
                  >
                    {heading}
                  </span>
                ) : null}
                {/* biome-ignore lint/a11y/useKeyWithClickEvents: keys go to the filter box or the list, which point at the active option */}
                <div
                  id={optionId(index)}
                  role="option"
                  aria-selected={isPicked(option.value)}
                  aria-disabled={option.disabled || undefined}
                  tabIndex={-1}
                  onMouseDown={(event) => event.preventDefault()}
                  onMouseMove={() => {
                    if (!option.disabled && index !== active) setActive(index);
                  }}
                  onClick={() => choose(option)}
                  className={cn(
                    "flex min-h-10 cursor-pointer items-start gap-2 px-3 py-2",
                    index === active && "bg-[#F2F1EC]",
                    option.disabled && "cursor-default text-[#8A877F]",
                  )}
                >
                  <Check
                    aria-hidden
                    className={cn(
                      "mt-0.5 size-4 flex-none",
                      isPicked(option.value) ? "visible" : "invisible",
                    )}
                  />
                  {option.icon ? (
                    <span aria-hidden className="mt-0.5 flex-none">
                      {option.icon}
                    </span>
                  ) : null}
                  <span className="min-w-0 flex-1 break-words">
                    {option.content ?? option.label}
                  </span>
                  {option.count === undefined ? null : (
                    <span className="flex-none text-[#6B6862]">
                      {option.count}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        {footer}
      </PopoverContent>
    </Popover>
  );
}
