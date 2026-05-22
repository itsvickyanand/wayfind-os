"use client";

import { useEffect, useRef, useState } from "react";

export type Pillar = {
  id: string;       // anchor id, e.g. "journey"
  label: string;    // "Journey"
  icon?: string;    // emoji marker
};

/**
 * Sticky 5-pillar nav. Uses IntersectionObserver to track which pillar
 * section is currently in view, and highlights the matching pill.
 *
 * Clicking a pill smooth-scrolls to that pillar's section. We compensate
 * for the sticky header's height so the section heading lands below it.
 */
export function PillarNav({
  pillars,
  offsetTop = 64,
}: {
  pillars: Pillar[];
  offsetTop?: number;
}) {
  const [activeId, setActiveId] = useState<string>(pillars[0]?.id ?? "");
  const navRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (typeof window === "undefined" || !("IntersectionObserver" in window))
      return;

    const targets = pillars
      .map((p) => document.getElementById(p.id))
      .filter((el): el is HTMLElement => Boolean(el));

    // The "active" pillar is the one whose top has just crossed the band
    // sitting just below the sticky header. Use a narrow rootMargin band
    // so the active state advances as the user scrolls naturally.
    const observer = new IntersectionObserver(
      (entries) => {
        // Pick the entry closest to the top among intersecting ones.
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible.length) setActiveId(visible[0].target.id);
      },
      {
        rootMargin: `-${offsetTop + 8}px 0px -75% 0px`,
        threshold: 0,
      },
    );

    targets.forEach((t) => observer.observe(t));
    return () => observer.disconnect();
  }, [pillars, offsetTop]);

  function goTo(id: string) {
    const el = document.getElementById(id);
    if (!el) return;
    const y = el.getBoundingClientRect().top + window.scrollY - offsetTop;
    window.scrollTo({ top: y, behavior: "smooth" });
  }

  return (
    <div
      ref={navRef}
      className="sticky top-[56px] z-40 -mx-4 mb-10 border-b border-line/60 bg-background/85 px-4 backdrop-blur sm:-mx-6 sm:px-6 lg:-mx-12 lg:px-12"
      data-pillar-nav
    >
      <div className="mx-auto flex max-w-6xl items-center gap-1 overflow-x-auto py-2 sm:gap-2">
        {pillars.map((p) => {
          const active = p.id === activeId;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => goTo(p.id)}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-[11px] font-medium uppercase tracking-[0.18em] transition-colors ${
                active
                  ? "bg-foreground text-background"
                  : "text-muted hover:bg-surface hover:text-foreground"
              }`}
            >
              {p.icon && (
                <span className="mr-1.5 text-sm leading-none">{p.icon}</span>
              )}
              {p.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
