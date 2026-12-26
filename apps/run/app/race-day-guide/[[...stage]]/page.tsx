import type { Metadata } from "next";
import { GuidePage } from "@bbr/ui";
import { getRunContent } from "../../../run-content";
import { GUIDE } from "../../../guide";

export const dynamicParams = false;
export function generateStaticParams() {
  return GUIDE.stages.map((s) => ({ stage: s.slug ? [s.slug] : [] }));
}

type Props = { params: Promise<{ stage?: string[] }> };
const slugOf = async (params: Props["params"]) => (await params).stage?.join("/") ?? "";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const slug = await slugOf(params);
  const stage = GUIDE.stages.find((s) => s.slug === slug);
  return {
    title: `${stage?.title ?? GUIDE.title} | Race day guide | Lake Placid Marathon`,
    robots: { index: false, follow: false }, // draft: held back from search until the facts are confirmed
  };
}

export default async function Page({ params }: Props) {
  return <GuidePage slug="run" content={await getRunContent()} stage={await slugOf(params)} />;
}
