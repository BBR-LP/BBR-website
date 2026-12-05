"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";

const TURN_EVERY_MS = 5000;

// A row of photos you swipe or step through with the two buttons. Plain scrolling underneath
// (scroll-snap), so touch, trackpad and arrow keys work without any script; the buttons are the
// extra for a mouse. With few enough photos to fit on screen the buttons are not shown.
//
// It also turns on its own, one photo every 5 seconds, back to the first after the last. It holds
// still while the pointer or keyboard is on it, while it is off screen or the tab is hidden, and for
// people whose device asks for less motion. Once a visitor swipes, scrolls or presses a button it
// stops for good, and a pause button is always there (people must be able to stop moving content).
export function Carousel({ label, children, buttonBg, buttonText }: { label: string; children: ReactNode; buttonBg: string; buttonText: string }) {
  const root = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLUListElement>(null);
  const [edge, setEdge] = useState({ start: true, end: true });
  const [playing, setPlaying] = useState(false); // turned on after load, unless less motion is asked for
  const [held, setHeld] = useState(false); // pointer or keyboard focus on it
  const [seen, setSeen] = useState(false); // on screen, tab visible

  const update = useCallback(() => {
    const el = track.current;
    if (!el) return;
    setEdge({ start: el.scrollLeft < 4, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 4 });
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
    const slide = el.firstElementChild as HTMLElement | null;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({ left: direction * (slide ? slide.offsetWidth + 16 : el.clientWidth), behavior: reduce ? "auto" : "smooth" });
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
        <div className="mt-6 flex justify-center gap-3">
          <button type="button" aria-label="Previous photo" disabled={edge.start} onClick={() => byHand(-1)} className={button} style={{ background: buttonBg, color: buttonText }}>‹</button>
          <button type="button" aria-label={playing ? "Stop the photos turning" : "Turn the photos"} onClick={() => setPlaying((p) => !p)} className={`${button} text-base`} style={{ background: buttonBg, color: buttonText }}>{playing ? "❚❚" : "▶"}</button>
          <button type="button" aria-label="Next photo" disabled={edge.end} onClick={() => byHand(1)} className={button} style={{ background: buttonBg, color: buttonText }}>›</button>
        </div>
      )}
    </div>
  );
}
