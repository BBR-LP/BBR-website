"use client";

import { Analytics, type BeforeSendEvent } from "@vercel/analytics/next";

// Vercel Web Analytics: cookieless visit counts, one project per site. The owners' own editing
// screens are left out, so their visits don't count and sign-in link addresses are never sent.
function skipStaffPages(event: BeforeSendEvent) {
  return /^\/(edit|keystatic)(\/|$)/.test(new URL(event.url).pathname) ? null : event;
}

export function SiteAnalytics() {
  return <Analytics beforeSend={skipStaffPages} />;
}
