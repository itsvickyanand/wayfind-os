import * as React from "react";
import Link from "next/link";

export function cn(...c: (string | false | undefined | null)[]) {
  return c.filter(Boolean).join(" ");
}

const btnBase =
  "inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 disabled:opacity-50 disabled:pointer-events-none";

const btnVariants = {
  primary:
    "bg-brand text-white shadow-sm shadow-brand/20 hover:bg-brand-dark hover:shadow-md hover:shadow-brand/25",
  secondary:
    "bg-surface text-foreground border border-line hover:border-zinc-400 hover:bg-zinc-50",
  ghost: "text-muted hover:bg-black/5 hover:text-foreground",
  danger: "bg-red-600 text-white shadow-sm hover:bg-red-700",
};
const btnSizes = { sm: "px-3 py-1.5 text-xs", md: "px-4 py-2.5 text-sm" };

export function Button({
  className,
  variant = "primary",
  size = "md",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: keyof typeof btnVariants;
  size?: keyof typeof btnSizes;
}) {
  return (
    <button
      className={cn(btnBase, btnVariants[variant], btnSizes[size], className)}
      {...props}
    />
  );
}

export function LinkButton({
  className,
  variant = "primary",
  href,
  children,
}: {
  className?: string;
  variant?: keyof typeof btnVariants;
  href: string;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className={cn(btnBase, btnVariants[variant], btnSizes.md, className)}
    >
      {children}
    </Link>
  );
}

const fieldBase =
  "w-full rounded-lg border border-line bg-surface px-3.5 py-2.5 text-sm text-foreground placeholder:text-zinc-400 outline-none transition-shadow focus:border-brand focus:ring-2 focus:ring-brand/15";

export function Input(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={cn(fieldBase, props.className)} />;
}

export function Textarea(
  props: React.TextareaHTMLAttributes<HTMLTextAreaElement>,
) {
  return <textarea {...props} className={cn(fieldBase, props.className)} />;
}

export function Select(props: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      {...props}
      className={cn(fieldBase, "appearance-none pr-9", props.className)}
    />
  );
}

export function Label(props: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return (
    <label
      {...props}
      className={cn(
        "mb-1.5 block text-xs font-medium tracking-wide text-muted",
        props.className,
      )}
    />
  );
}

export function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <Label>{label}</Label>
      {children}
    </div>
  );
}

export function Card({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-line bg-surface p-5 shadow-[0_1px_3px_rgba(26,23,20,0.04),0_8px_24px_-12px_rgba(26,23,20,0.08)] transition-shadow duration-200 hover:shadow-[0_1px_3px_rgba(26,23,20,0.05),0_14px_34px_-14px_rgba(26,23,20,0.14)]",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function StatCard({
  label,
  value,
  hint,
  icon,
  accent,
}: {
  label: string;
  value: React.ReactNode;
  hint?: string;
  icon?: React.ReactNode;
  accent?: "brand" | "gold" | "green" | "default";
}) {
  const ring = {
    brand: "bg-brand-tint text-brand",
    gold: "bg-amber-50 text-gold",
    green: "bg-green-50 text-green-600",
    default: "bg-zinc-100 text-zinc-500",
  }[accent ?? "default"];
  return (
    <Card className="flex items-start justify-between gap-3">
      <div>
        <div className="text-xs font-medium uppercase tracking-wider text-muted">
          {label}
        </div>
        <div className="mt-2 font-display text-3xl font-semibold text-foreground">
          {value}
        </div>
        {hint && <div className="mt-1 text-xs text-muted">{hint}</div>}
      </div>
      {icon && (
        <div
          className={cn(
            "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
            ring,
          )}
        >
          {icon}
        </div>
      )}
    </Card>
  );
}

export function PageHeader({
  title,
  subtitle,
  eyebrow,
  action,
}: {
  title: string;
  subtitle?: string;
  eyebrow?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-7 flex items-end justify-between gap-4">
      <div>
        {eyebrow && (
          <div className="mb-1 text-xs font-semibold uppercase tracking-[0.18em] text-brand">
            {eyebrow}
          </div>
        )}
        <h1 className="font-display text-3xl font-semibold tracking-tight text-foreground">
          {title}
        </h1>
        {subtitle && <p className="mt-1.5 text-sm text-muted">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

const badgeColors: Record<string, string> = {
  gray: "bg-zinc-100 text-zinc-600 ring-zinc-200",
  green: "bg-green-50 text-green-700 ring-green-200",
  red: "bg-red-50 text-red-700 ring-red-200",
  amber: "bg-amber-50 text-amber-700 ring-amber-200",
  blue: "bg-sky-50 text-sky-700 ring-sky-200",
};

export function Badge({
  children,
  color = "gray",
}: {
  children: React.ReactNode;
  color?: keyof typeof badgeColors;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ring-1 ring-inset",
        badgeColors[color],
      )}
    >
      {children}
    </span>
  );
}

export function Table({ children }: { children: React.ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-line bg-surface shadow-[0_1px_3px_rgba(26,23,20,0.04)]">
      <table className="w-full text-sm">{children}</table>
    </div>
  );
}

export function Th({ children }: { children: React.ReactNode }) {
  return (
    <th className="border-b border-line bg-zinc-50/60 px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-muted">
      {children}
    </th>
  );
}

export function Td({ children }: { children: React.ReactNode }) {
  return (
    <td className="border-b border-line/70 px-4 py-3.5 text-foreground">
      {children}
    </td>
  );
}

export function EmptyState({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-line bg-surface/60 p-12 text-center text-sm text-muted">
      {children}
    </div>
  );
}
