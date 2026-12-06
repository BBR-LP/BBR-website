import { editorRobots } from "@bbr/ui";

export default function robots() {
  return { ...editorRobots(), sitemap: "https://lakeplacidmarathon.com/sitemap.xml" };
}
