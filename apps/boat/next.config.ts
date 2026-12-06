import type { NextConfig } from "next";

// Old Squarespace addresses that still pointed at real pages; send them to the home page.
const oldAddresses = ["/contact-1", "/gifts", "/faq", "/faqs", "/contact"];

const config: NextConfig = {
  transpilePackages: ["@bbr/ui"],
  async redirects() {
    return oldAddresses.map((source) => ({ source, destination: "/", permanent: true }));
  },
};

export default config;
