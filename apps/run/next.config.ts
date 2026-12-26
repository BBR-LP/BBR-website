import type { NextConfig } from "next";

// Every address on the old WordPress site (its page and event sitemaps, 2026-12-06), sent permanently to the
// part of the new page that now holds that content, so old links, bookmarks and search results keep working.
// The new site is one page; a "#name" is the section on it. Pages with no section of their own go to the top.
// /photos is left out on purpose: on the new site it is the photo upload page the QR stickers open.
const oldAddresses: Record<string, string> = {
  "/home/register": "/#race",
  "/register": "/#race",
  "/race-info": "/#race",
  "/events": "/#race",
  "/events/:event": "/#race", // the marathon, half marathon, 10K and children's run pages
  "/course": "/#location",
  "/images_course/06marathonRELAYleg3_4.pdf": "/#location", // old course maps
  "/images_course/06halfmarathon.pdf": "/#location",
  "/faq": "/#good-to-know",
  "/results": "/#good-to-know", // the FAQ says where to find results
  "/merchandise": "/#merch",
  "/contacts": "/#visit",
  "/mothers-day-10k": "https://mothersdayrunlp.com/", // the 10K now has its own site
  "/lodging": "/",
  "/parking": "/",
  "/destination": "/",
  "/resident-advisory": "/", // 2026 road closures, out of date
  "/sponsors": "/",
  "/be-a-sponsor": "/",
  "/get-involved": "/",
  "/volunteer": "/",
  "/giveaway": "/",
  "/members": "/",
  "/activity": "/",
};

const config: NextConfig = {
  transpilePackages: ["@bbr/ui"],
  async redirects() {
    return Object.entries(oldAddresses).map(([source, destination]) => ({ source, destination, permanent: true }));
  },
};

export default config;
