"use client";

import { useEffect, useRef, useState } from "react";

// Reveals children with a fade + slide once they enter the viewport. Disconnects
// after first reveal so the animation never replays on scroll-up.
export function Reveal({
  children,
  delay = 0,
  className = "",
  as: Tag = "div",
  threshold = 0.15,
  y = 24,
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
  as?: React.ElementType;
  threshold?: number;
  y?: number;
}) {
  const ref = useRef<HTMLElement | null>(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    if (!ref.current) return;
    if (typeof IntersectionObserver === "undefined") {
      setShown(true);
      return;
    }
    const el = ref.current;
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setShown(true);
          obs.disconnect();
        }
      },
      { threshold, rootMargin: "0px 0px -10% 0px" },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [threshold]);

  return (
    <Tag
      ref={ref as React.MutableRefObject<HTMLElement>}
      className={className}
      style={{
        transition:
          "opacity 900ms cubic-bezier(0.22, 1, 0.36, 1), transform 900ms cubic-bezier(0.22, 1, 0.36, 1)",
        transitionDelay: `${delay}ms`,
        opacity: shown ? 1 : 0,
        transform: shown ? "translateY(0)" : `translateY(${y}px)`,
        willChange: "opacity, transform",
      }}
    >
      {children}
    </Tag>
  );
}

// CSS-driven parallax: applies a small vertical translate to a background image
// proportional to scroll. Light-weight (single rAF-throttled listener).
export function ParallaxImage({
  src,
  className,
  overlay = true,
  speed = 0.18,
}: {
  src: string;
  className?: string;
  overlay?: boolean;
  speed?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let raf = 0;
    function apply() {
      if (!ref.current) return;
      const rect = ref.current.getBoundingClientRect();
      const offset = rect.top + rect.height / 2 - window.innerHeight / 2;
      const y = Math.max(-160, Math.min(160, offset * speed * -1));
      ref.current.style.setProperty("--py", `${y}px`);
    }
    function onScroll() {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        apply();
        raf = 0;
      });
    }
    apply();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [speed]);

  return (
    <div
      ref={ref}
      className={`relative overflow-hidden ${className ?? ""}`}
      style={{ "--py": "0px" } as React.CSSProperties}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt=""
        className="absolute inset-0 h-[120%] w-full object-cover"
        style={{
          transform: "translate3d(0, var(--py), 0) scale(1.08)",
          willChange: "transform",
        }}
      />
      {overlay && (
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, rgba(20,17,15,0.30) 0%, rgba(20,17,15,0.20) 40%, rgba(20,17,15,0.90) 100%)",
          }}
        />
      )}
    </div>
  );
}

// Animated number — counts from 0 to `value` with ease-out cubic when mounted
// or when it scrolls into view.
export function CountUp({
  value,
  durationMs = 1400,
  format = (n: number) => n.toString(),
  className,
}: {
  value: number;
  durationMs?: number;
  format?: (n: number) => string;
  className?: string;
}) {
  const [n, setN] = useState(0);
  const ref = useRef<HTMLSpanElement>(null);
  const [active, setActive] = useState(false);

  useEffect(() => {
    if (!ref.current || typeof IntersectionObserver === "undefined") {
      setActive(true);
      return;
    }
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setActive(true);
          obs.disconnect();
        }
      },
      { threshold: 0.4 },
    );
    obs.observe(ref.current);
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    if (!active) return;
    let raf = 0;
    const start = performance.now();
    function tick(now: number) {
      const t = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      setN(value * eased);
      if (t < 1) raf = requestAnimationFrame(tick);
    }
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, durationMs, active]);

  return (
    <span ref={ref} className={className}>
      {format(Math.round(n))}
    </span>
  );
}
