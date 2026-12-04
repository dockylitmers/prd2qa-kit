import type { Metadata } from "next";
import type { ReactNode } from "react";

// The board is for the client and the team only, on every host.
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

type Props = {
  children: ReactNode;
};

export default function Prd2qaLayout({ children }: Props) {
  return (
    <div className="min-h-screen bg-[#F5F4F0] text-sm leading-normal text-[#1C1B19]">
      {children}
    </div>
  );
}
