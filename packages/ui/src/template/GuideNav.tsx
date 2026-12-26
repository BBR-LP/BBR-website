"use client";

import { useEffect, useRef } from "react";
import type { Brand } from "./types";

type Item = { href: string; label: string; short?: string; apart?: boolean };

// The guide's own navigation, inside the sticky header so it stays put. On a phone it is one row
// that scrolls sideways, opened with the current stage in view.
export function GuideNav({ items, current, color }: { items: Item[]; current: string; color: Brand["color"] }) {
  const row = useRef<HTMLUListElement>(null);
  useEffect(() => {
    const list = row.current;
    const here = list?.querySelector<HTMLElement>("[aria-current]")?.parentElement;
    // Sideways only: scrollIntoView could move the page too.
    if (list && here) list.scrollLeft = here.offsetLeft - (list.clientWidth - here.offsetWidth) / 2;
  }, [current]);

  return (
    <nav aria-label="Race day guide" className="border-t" style={{ borderColor: color.neutral_border }}>
      <ul ref={row} className="relative mx-auto flex max-w-3xl overflow-x-auto px-2 [scrollbar-width:none]">
        {items.map((i) => (
          <li key={i.href} className={`shrink-0 ${i.apart ? "ml-2 border-l pl-2 sm:ml-auto" : ""}`} style={{ borderColor: color.neutral_border }}>
            <a href={i.href} aria-current={i.href === current ? "page" : undefined} className="block border-b-2 px-3 py-3 text-sm font-medium"
              style={i.href === current ? { borderColor: color.secondary_text, color: color.neutral_text } : { borderColor: "transparent", color: color.neutral_text_muted }}>
              {i.short ? <><span className="sm:hidden">{i.short}</span><span className="hidden sm:inline">{i.label}</span></> : i.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
