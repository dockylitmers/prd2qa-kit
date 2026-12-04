"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { LangToggle } from "@/features/prd2qa/components/LangToggle";
import {
  useBoardUser,
  usePrd2qa,
} from "@/features/prd2qa/components/Prd2qaProvider";
import {
  useLogout,
  useUnreadCount,
} from "@/features/prd2qa/hooks/usePrd2qaBoard";
import { PRD2QA_LOGIN_PATH, prd2qaPaths } from "@/features/prd2qa/lib/routes";
import { cn } from "@/lib/utils";

type Props = {
  serviceName: string;
};

export function BoardHeader({ serviceName }: Props) {
  const { text } = usePrd2qa();
  const user = useBoardUser();
  const pathname = usePathname();
  const logout = useLogout();
  const unread = useUnreadCount();
  const hasUnread = (unread.data ?? 0) > 0;

  const items = [
    {
      href: prd2qaPaths.storyboard(),
      label: text.storyboard,
      // A screen's detail belongs to the storyboard.
      isActive:
        pathname.startsWith("/prd2qa/storyboard") ||
        pathname.startsWith("/prd2qa/screens"),
    },
    {
      href: prd2qaPaths.prd,
      label: text.prd,
      isActive: pathname.startsWith(prd2qaPaths.prd),
    },
    {
      href: prd2qaPaths.discussions,
      label: text.discussions,
      isActive: pathname.startsWith(prd2qaPaths.discussions),
    },
    {
      href: prd2qaPaths.guide,
      label: text.guide,
      isActive: pathname.startsWith(prd2qaPaths.guide),
    },
    {
      href: prd2qaPaths.notifications,
      label: text.notifications,
      isActive: pathname.startsWith(prd2qaPaths.notifications),
      hasDot: hasUnread,
    },
    ...(user.role === "admin"
      ? [
          {
            href: prd2qaPaths.people,
            label: text.people,
            isActive: pathname.startsWith(prd2qaPaths.people),
          },
        ]
      : []),
  ];

  const handleLogout = () => {
    logout.mutate(undefined, {
      onSettled: () => window.location.assign(PRD2QA_LOGIN_PATH),
    });
  };

  return (
    <header className="border-b border-[#E3E1DA] bg-white">
      <div className="mx-auto flex max-w-[1360px] flex-wrap items-center gap-x-7 gap-y-2 px-4 py-3 sm:px-6">
        <Link
          href={prd2qaPaths.storyboard()}
          className="rounded-sm text-[17px] font-bold no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2347B8]"
        >
          {serviceName}
        </Link>
        <nav aria-label={text.menu} className="flex flex-wrap gap-1">
          {items.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={item.isActive ? "page" : undefined}
              className={cn(
                "relative rounded-lg px-3 py-2 text-sm no-underline",
                item.isActive
                  ? "bg-[#EFEDE7] font-semibold text-[#1C1B19]"
                  : "text-[#4D4B46] hover:bg-[#F5F4F0]",
              )}
            >
              {item.label}
              {"hasDot" in item && item.hasDot ? (
                <>
                  <span
                    aria-hidden
                    className="absolute top-1.5 right-1 size-2 rounded-full bg-[#D92D20]"
                  />
                  <span className="sr-only">, {text.hasUnread}</span>
                </>
              ) : null}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-3">
          <LangToggle />
          <DropdownMenu>
            <DropdownMenuTrigger
              aria-label={text.account}
              className="flex min-h-10 items-center gap-2 rounded-lg px-1.5 text-sm hover:bg-[#F5F4F0]"
            >
              <span
                aria-hidden
                className="inline-flex size-[30px] items-center justify-center rounded-full bg-[#1C1B19] text-xs font-semibold text-white"
              >
                {user.name.slice(0, 1).toUpperCase()}
              </span>
              <span>{user.name}</span>
              <svg
                aria-hidden="true"
                viewBox="0 0 16 16"
                className="size-4 fill-current text-[#4D4B46]"
              >
                <path d="M4 6h8l-4 4.5z" />
              </svg>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel className="font-normal text-[#4D4B46]">
                {user.email}
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={handleLogout}>
                {text.logout}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  );
}
