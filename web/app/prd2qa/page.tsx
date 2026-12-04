import { redirect } from "next/navigation";

import { prd2qaPaths } from "@/features/prd2qa/lib/routes";

export default function Prd2qaIndexPage() {
  redirect(prd2qaPaths.storyboard());
}
