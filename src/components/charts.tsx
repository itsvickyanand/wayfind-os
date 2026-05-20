import * as React from "react";

const BRAND = "#c8102e";
const GOLD = "#b8893b";
const PALETTE = [
  "#c8102e",
  "#b8893b",
  "#3f7d6e",
  "#5b6bbf",
  "#c9743b",
  "#8a8f98",
];

function fmt(n: number) {
  if (n >= 1e7) return (n / 1e7).toFixed(1).replace(/\.0$/, "") + "Cr";
  if (n >= 1e5) return (n / 1e5).toFixed(1).replace(/\.0$/, "") + "L";
  if (n >= 1e3) return (n / 1e3).toFixed(1).replace(/\.0$/, "") + "k";
  return String(Math.round(n));
}

/** Donut / ring with center label. */
export function Donut({
  segments,
  size = 160,
  thickness = 18,
  centerLabel,
  centerSub,
}: {
  segments: { label: string; value: number; color?: string }[];
  size?: number;
  thickness?: number;
  centerLabel?: string;
  centerSub?: string;
}) {
  const total = segments.reduce((s, x) => s + x.value, 0) || 1;
  const r = (size - thickness) / 2;
  const c = 2 * Math.PI * r;
  let offset = 0;

  return (
    <div className="flex items-center gap-5">
      <svg width={size} height={size} className="shrink-0 -rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="#ece6dc"
          strokeWidth={thickness}
        />
        {segments.map((s, i) => {
          const len = (s.value / total) * c;
          const el = (
            <circle
              key={i}
              cx={size / 2}
              cy={size / 2}
              r={r}
              fill="none"
              stroke={s.color ?? PALETTE[i % PALETTE.length]}
              strokeWidth={thickness}
              strokeDasharray={`${len} ${c - len}`}
              strokeDashoffset={-offset}
              strokeLinecap="butt"
              className="rl-arc"
              style={{ animationDelay: `${i * 120}ms` }}
            />
          );
          offset += len;
          return el;
        })}
      </svg>
      <div className="min-w-0">
        {centerLabel !== undefined && (
          <div className="font-display text-2xl font-semibold text-foreground">
            {centerLabel}
          </div>
        )}
        {centerSub && (
          <div className="mb-2 text-xs text-muted">{centerSub}</div>
        )}
        <ul className="space-y-1.5">
          {segments.map((s, i) => (
            <li key={i} className="flex items-center gap-2 text-xs">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{
                  background: s.color ?? PALETTE[i % PALETTE.length],
                }}
              />
              <span className="text-muted">{s.label}</span>
              <span className="ml-auto font-medium text-foreground">
                {fmt(s.value)}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/** Horizontal ranked bar list. */
export function BarList({
  items,
  valueFormat,
}: {
  items: { label: string; value: number }[];
  valueFormat?: (n: number) => string;
}) {
  const max = Math.max(1, ...items.map((i) => i.value));
  const f = valueFormat ?? ((n: number) => fmt(n));
  return (
    <div className="space-y-3">
      {items.map((it, i) => (
        <div key={i}>
          <div className="mb-1 flex justify-between text-xs">
            <span className="text-foreground">{it.label}</span>
            <span className="font-medium text-muted">{f(it.value)}</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-line">
            <div
              className="rl-bar h-2 rounded-full"
              style={{
                width: `${Math.max(3, (it.value / max) * 100)}%`,
                background: i === 0 ? BRAND : GOLD,
                animationDelay: `${i * 70}ms`,
              }}
            />
          </div>
        </div>
      ))}
      {items.length === 0 && (
        <div className="text-sm text-muted">No data yet.</div>
      )}
    </div>
  );
}

/** Stepped funnel, widest at top. */
export function Funnel({
  steps,
}: {
  steps: { label: string; value: number }[];
}) {
  const max = Math.max(1, ...steps.map((s) => s.value));
  return (
    <div className="space-y-1.5">
      {steps.map((s, i) => {
        const pct = Math.max(6, (s.value / max) * 100);
        const conv =
          i > 0 && steps[i - 1].value > 0
            ? Math.round((s.value / steps[i - 1].value) * 100)
            : null;
        return (
          <div key={i} className="flex items-center gap-3">
            <div className="w-28 shrink-0 text-right text-xs text-muted">
              {s.label}
            </div>
            <div className="relative h-9 flex-1 rounded-md bg-line/60">
              <div
                className="rl-bar flex h-9 items-center rounded-md px-3 text-xs font-semibold text-white transition-all"
                style={{
                  width: `${pct}%`,
                  background: `linear-gradient(90deg, ${BRAND}, ${BRAND}cc)`,
                  animationDelay: `${i * 60}ms`,
                }}
              >
                {s.value}
              </div>
            </div>
            <div className="w-12 shrink-0 text-xs text-muted">
              {conv !== null ? `${conv}%` : ""}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** Smooth area sparkline. */
export function AreaSpark({
  data,
  width = 520,
  height = 90,
}: {
  data: number[];
  width?: number;
  height?: number;
}) {
  if (data.length < 2) {
    return (
      <div className="flex h-[90px] items-center justify-center text-sm text-muted">
        Not enough data yet.
      </div>
    );
  }
  const max = Math.max(...data, 1);
  const min = Math.min(...data, 0);
  const span = max - min || 1;
  const stepX = width / (data.length - 1);
  const pts = data.map((d, i) => ({
    x: i * stepX,
    y: height - ((d - min) / span) * (height - 8) - 4,
  }));
  const line = pts
    .map((p, i) => `${i === 0 ? "M" : "L"}${p.x},${p.y}`)
    .join(" ");
  const area = `${line} L${width},${height} L0,${height} Z`;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="h-[90px] w-full"
      preserveAspectRatio="none"
    >
      <defs>
        <linearGradient id="spark" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={BRAND} stopOpacity="0.28" />
          <stop offset="100%" stopColor={BRAND} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill="url(#spark)" className="rl-fade-up" />
      <path
        d={line}
        fill="none"
        stroke={BRAND}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
        className="rl-draw"
      />
    </svg>
  );
}

/** Thin labeled progress meter. */
export function Meter({
  value,
  max,
  label,
  valueText,
}: {
  value: number;
  max: number;
  label: string;
  valueText?: string;
}) {
  const pct = Math.min(100, Math.round((value / (max || 1)) * 100));
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between">
        <span className="text-sm text-muted">{label}</span>
        <span className="font-display text-sm font-semibold text-foreground">
          {valueText ?? `${pct}%`}
        </span>
      </div>
      <div className="h-2.5 w-full overflow-hidden rounded-full bg-line">
        <div
          className="rl-bar h-2.5 rounded-full"
          style={{
            width: `${pct}%`,
            background: `linear-gradient(90deg, ${GOLD}, ${BRAND})`,
          }}
        />
      </div>
    </div>
  );
}
