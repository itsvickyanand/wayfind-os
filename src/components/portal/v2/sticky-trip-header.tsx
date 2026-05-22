"use client";

import { useEffect, useState } from "react";

/**
 * Sticky chrome at the very top of the redesigned portal.
 *
 * - Hidden when the user is in the hero (>0px AND <40% of hero scrolled).
 * - Slides in once they scroll past ~50% of viewport height.
 * - Compresses on further scroll (we keep it short to maximise content).
 *
 * Holds: brand mark · trip identity (title + dates + status pill) ·
 * primary action (Approve & Sign / Download / View itinerary).
 */
export function StickyTripHeader({
  brand,
  title,
  dateLabel,
  status,
  primaryCta,
}: {
  brand: string;
  title: string;
  dateLabel: string;
  status: "draft" | "awaiting" | "signed" | "departed";
  primaryCta?: { label: string; href?: string; onClick?: () => void };
}) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      const threshold = Math.max(360, window.innerHeight * 0.55);
      setVisible(window.scrollY > threshold);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const statusCopy: Record<typeof status, { label: string; tone: string }> = {
    draft: { label: "Draft", tone: "text-muted" },
    awaiting: { label: "Awaiting your approval", tone: "text-brand" },
    signed: { label: "Sealed & confirmed", tone: "text-emerald-700" },
    departed: { label: "On your journey", tone: "text-emerald-700" },
  };
  const st = statusCopy[status];

  return (
    <header
      aria-hidden={!visible}
      className={`fixed inset-x-0 top-0 z-50 border-b border-line/60 bg-background/90 backdrop-blur transition-transform duration-300 ${
        visible ? "translate-y-0" : "-translate-y-full"
      }`}
    >
      <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-3 sm:px-6 lg:px-12">
        {/* Brand */}
        <div className="font-display text-base font-semibold uppercase tracking-[0.18em] text-foreground">
          {brand}
        </div>

        {/* Trip identity */}
        <div className="min-w-0 flex-1">
          <div className="truncate font-display text-sm font-semibold text-foreground">
            {title}
          </div>
          <div className="flex items-center gap-2 text-[11px] text-muted">
            <span>{dateLabel}</span>
            <span className="text-line">·</span>
            <span className={st.tone}>{st.label}</span>
          </div>
        </div>

        {/* Primary CTA */}
        {primaryCta && (
          primaryCta.href ? (
            <a
              href={primaryCta.href}
              target={primaryCta.href.startsWith("/") ? undefined : "_blank"}
              rel={primaryCta.href.startsWith("/") ? undefined : "noopener noreferrer"}
              className="shrink-0 rounded-full bg-brand px-4 py-1.5 text-xs font-medium text-white hover:bg-brand/90"
            >
              {primaryCta.label}
            </a>
          ) : (
            <button
              type="button"
              onClick={primaryCta.onClick}
              className="shrink-0 rounded-full bg-brand px-4 py-1.5 text-xs font-medium text-white hover:bg-brand/90"
            >
              {primaryCta.label}
            </button>
          )
        )}
      </div>
    </header>
  );
}
