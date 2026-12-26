import type { NextConfig } from "next";

// Old Squarespace addresses that still pointed at real pages; send them to the home page.
const oldAddresses = ["/contact-1", "/gifts", "/faq", "/faqs", "/contact"];

// Addresses visitors still tried after the move (December 2026), each sent to the closest part of the page.
const movedSections: Record<string, string> = { "/cart": "/", "/location": "/#location", "/contact-us": "/#visit" };

const config: NextConfig = {
  transpilePackages: ["@bbr/ui"],
  async redirects() {
    return [
      ...oldAddresses.map((source) => ({ source, destination: "/", permanent: true })),
      ...Object.entries(movedSections).map(([source, destination]) => ({ source, destination, permanent: true })),
    ];
  },
};

export default config;
