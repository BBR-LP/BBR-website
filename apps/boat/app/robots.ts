import { editorRobots } from "@bbr/ui";

export default function robots() {
  return { ...editorRobots(), sitemap: "https://www.mlboatrental.com/sitemap.xml" };
}
