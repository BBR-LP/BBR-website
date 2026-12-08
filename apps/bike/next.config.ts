import type { NextConfig } from "next";

// Every page on the old Squarespace site (its sitemap, 2026-12-08), sent permanently to the part of the new
// page that now holds that content (bre/bike/work/002). The new site is one page; "#name" is a section on it.
const oldAddresses: Record<string, string> = {
  "/home": "/",
  "/instructors": "/#rates", // the old Rates page
  "/hours": "/#rates",
  "/contact": "/#visit",
  "/gallery": "/#gallery",
  "/faqs": "/#good-to-know",
  "/free-trial": "/",
  "/privacy-policy": "/",
  "/terms-and-conditions": "/",
  "/s/Rental-agreement-BLP-v-May-2026.pdf": "/", // not hosted: signed at the shop (bre/client-supplied keeps it)
};

const config: NextConfig = {
  transpilePackages: ["@bbr/ui"],
  async redirects() {
    return Object.entries(oldAddresses).map(([source, destination]) => ({ source, destination, permanent: true }));
  },
};

export default config;
