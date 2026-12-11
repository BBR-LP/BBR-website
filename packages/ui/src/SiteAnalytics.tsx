"use client";

import { track } from "@vercel/analytics";
import { Analytics, type BeforeSendEvent } from "@vercel/analytics/next";
import { useEffect } from "react";

// Vercel Web Analytics: cookieless visit and button-click counts, one project per site. The owners' own editing
// screens are left out, so their visits don't count and sign-in link addresses are never sent.
// The count also has to be switched on in each Vercel project, followed by a new deployment.
function skipStaffPages(event: BeforeSendEvent) {
  return /^\/(edit|keystatic)(\/|$)/.test(new URL(event.url).pathname) ? null : event;
}

export function SiteAnalytics() {
  // One listener for every link marked with `tracked()`; the link then opens as usual. It listens on the
  // way down, so a menu that closes on click can't swallow it.
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const link = (e.target as Element).closest<HTMLElement>("[data-track]");
      if (link) track(link.dataset.track!, JSON.parse(link.dataset.detail!));
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  return <Analytics beforeSend={skipStaffPages} />;
}
