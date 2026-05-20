"use client";

import { useEffect, useRef, useState } from "react";

export function CountUp({
  value,
  duration = 800,
  prefix,
  suffix,
}: {
  value: number;
  duration?: number;
  prefix?: string;
  suffix?: string;
}) {
  const [n, setN] = useState(0);
  const startTs = useRef<number | null>(null);

  useEffect(() => {
    let raf = 0;
    const step = (ts: number) => {
      if (startTs.current === null) startTs.current = ts;
      const t = Math.min(1, (ts - startTs.current) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setN(value * eased);
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);

  return (
    <span>
      {prefix ?? ""}
      {Math.round(n).toLocaleString("en-IN")}
      {suffix ?? ""}
    </span>
  );
}
