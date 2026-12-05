import type { Metadata } from "next";
import { getSite } from "@bbr/ui";
import { EditPage } from "@bbr/ui/signin";

export const metadata: Metadata = { title: "Edit the site", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default function Page() {
  return <EditPage siteName={getSite("mothers-day").name} />;
}
