"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";

const TURN_EVERY_MS = 5000;

// A row of photos you swipe or step through with the two buttons or the dots. Plain scrolling underneath
// (scroll-snap), so touch, trackpad and arrow keys work without any script; the buttons and dots are the
// extra for a mouse. One dot per place the row can stop (on a phone, one per photo; on a computer, where
// three show at once, fewer). With few enough photos to fit on screen neither is shown.
//
// It also turns on its own, one photo every 5 seconds, back to the first after the last. It holds
// still while the pointer or keyboard is on it, while it is off screen or the tab is hidden, and for
// people whose device asks for less motion. Once a visitor swipes, scrolls or presses an arrow or a dot
// it stops for good, and a pause button is always there (people must be able to stop moving content).
export function Carousel({ label, children, buttonBg, buttonText }: { label: string; children: ReactNode; buttonBg: string; buttonText: string }) {
  const root = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLUListElement>(null);
  const [edge, setEdge] = useState({ start: true, end: true });
  const [playing, setPlaying] = useState(false); // turned on after load, unless less motion is asked for
  const [held, setHeld] = useState(false); // pointer or keyboard focus on it
  const [seen, setSeen] = useState(false); // on screen, tab visible
  const [dots, setDots] = useState({ at: 0, count: 1 }); // which stop the row is at, of how many

  // How far one photo moves the row: its width plus the gap between photos.
  const stride = (el: HTMLElement) => ((el.firstElementChild as HTMLElement | null)?.offsetWidth ?? el.clientWidth) + 16;

  const update = useCallback(() => {
    const el = track.current;
    if (!el) return;
    const end = el.scrollLeft + el.clientWidth >= el.scrollWidth - 4;
    setEdge({ start: el.scrollLeft < 4, end });
    const count = Math.round((el.scrollWidth - el.clientWidth) / stride(el)) + 1;
    setDots({ count, at: end ? count - 1 : Math.round(el.scrollLeft / stride(el)) });
  }, []);

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    update();
    el.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      el.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [update]);

  useEffect(() => {
    setPlaying(!window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, []);

  // A visitor's own swipe, scroll or arrow key moves the row; any move the carousel didn't make itself
  // in the last moment stops the turning for good. Scrolling the page up and down doesn't move the row.
  const autoAt = useRef(0);
  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const moved = () => { if (Date.now() - autoAt.current > 1200) setPlaying(false); };
    el.addEventListener("scroll", moved, { passive: true });
    return () => el.removeEventListener("scroll", moved);
  }, []);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    let onScreen = false;
    const check = () => setSeen(onScreen && document.visibilityState === "visible");
    const io = new IntersectionObserver(([entry]) => { onScreen = entry.isIntersecting; check(); }, { threshold: 0.5 });
    io.observe(el);
    document.addEventListener("visibilitychange", check);
    return () => {
      io.disconnect();
      document.removeEventListener("visibilitychange", check);
    };
  }, []);

  const step = useCallback((direction: 1 | -1) => {
    const el = track.current;
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({ left: direction * stride(el), behavior: reduce ? "auto" : "smooth" });
  }, []);

  const scrolls = !(edge.start && edge.end);
  const turning = playing && scrolls && seen && !held;

  useEffect(() => {
    if (!turning) return;
    const id = window.setInterval(() => {
      const el = track.current;
      if (!el) return;
      autoAt.current = Date.now();
      if (el.scrollLeft + el.clientWidth >= el.scrollWidth - 4) el.scrollTo({ left: 0, behavior: "smooth" });
      else step(1);
    }, TURN_EVERY_MS);
    return () => window.clearInterval(id);
  }, [turning, step]);

  const byHand = (direction: 1 | -1) => {
    setPlaying(false);
    autoAt.current = Date.now();
    step(direction);
  };

  const goTo = (i: number) => {
    const el = track.current;
    if (!el) return;
    setPlaying(false);
    autoAt.current = Date.now();
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // scrollBy, not scrollTo: in Chrome a smooth scrollTo to anywhere but the start was cancelled here (2026-12-05).
    el.scrollBy({ left: i * stride(el) - el.scrollLeft, behavior: reduce ? "auto" : "smooth" });
  };

  const button = "h-11 w-11 rounded-full text-xl leading-none transition-opacity disabled:opacity-30";
  return (
    <div
      ref={root}
      role="region"
      aria-roledescription="carousel"
      aria-label={label}
      onPointerEnter={() => setHeld(true)}
      onPointerLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setHeld(false); }}
    >
      <ul
        ref={track}
        tabIndex={0}
        aria-label={label}
        aria-live={turning ? "off" : "polite"}
        className="flex gap-4 overflow-x-auto snap-x snap-mandatory [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {children}
      </ul>
      {scrolls && (
        <div className="mt-5 flex justify-center">
          {Array.from({ length: dots.count }, (_, i) => (
            <button
              key={i}
              type="button"
              aria-label={`Show photo ${i + 1} of ${dots.count}`}
              aria-current={i === dots.at ? "true" : undefined}
              onClick={() => goTo(i)}
              className="flex h-8 w-8 items-center justify-center"
            >
              <span className="block h-2.5 w-2.5 rounded-full transition-opacity" style={{ background: buttonBg, opacity: i === dots.at ? 1 : 0.3 }} />
            </button>
          ))}
        </div>
      )}
      {scrolls && (
        <div className="mt-3 flex justify-center gap-3">
          <button type="button" aria-label="Previous photo" disabled={edge.start} onClick={() => byHand(-1)} className={button} style={{ background: buttonBg, color: buttonText }}>‹</button>
          <button type="button" aria-label={playing ? "Stop the photos turning" : "Turn the photos"} onClick={() => setPlaying((p) => !p)} className={`${button} text-base`} style={{ background: buttonBg, color: buttonText }}>{playing ? "❚❚" : "▶"}</button>
          <button type="button" aria-label="Next photo" disabled={edge.end} onClick={() => byHand(1)} className={button} style={{ background: buttonBg, color: buttonText }}>›</button>
        </div>
      )}
    </div>
  );
}
