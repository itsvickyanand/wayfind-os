"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Search,
  ChevronRight,
  CornerDownLeft,
  Menu,
  Users,
  UserRound,
  Route,
  FileText,
  Receipt,
  MapPin,
} from "lucide-react";

type Result = {
  kind: "lead" | "client" | "itinerary" | "quotation" | "invoice" | "destination";
  id: string;
  title: string;
  subtitle: string;
  href: string;
};

const KIND_META: Record<
  Result["kind"],
  { label: string; icon: React.ElementType }
> = {
  lead: { label: "Leads", icon: Users },
  client: { label: "Clients", icon: UserRound },
  itinerary: { label: "Itineraries", icon: Route },
  quotation: { label: "Quotations", icon: FileText },
  invoice: { label: "Invoices", icon: Receipt },
  destination: { label: "Destinations", icon: MapPin },
};

const SEGMENT_LABEL: Record<string, string> = {
  crm: "CRM",
  leads: "Leads",
  clients: "Clients",
  masters: "Masters",
  destinations: "Destinations",
  hotels: "Hotels & Stays",
  activities: "Activities",
  transport: "Transport",
  "meal-plans": "Meal Plans",
  visa: "Visa Services",
  markup: "Markup & Pricing",
  vendors: "Vendors",
  itineraries: "Itineraries",
  quotations: "Quotations",
  invoices: "Invoices",
  bookings: "Bookings",
  tasks: "Tasks",
  reports: "Reports",
  executive: "Executive",
  admin: "Administration",
  users: "Users",
  roles: "Roles",
  settings: "Settings",
  notifications: "Notifications",
  dashboard: "Dashboard",
  new: "New",
};

function humanize(seg: string) {
  if (SEGMENT_LABEL[seg]) return SEGMENT_LABEL[seg];
  if (seg.length > 14) return seg.slice(0, 6) + "…";
  return seg
    .split(/[-_]/g)
    .map((s) => s[0]?.toUpperCase() + s.slice(1))
    .join(" ");
}

export function AppChrome() {
  const [open, setOpen] = React.useState(false);
  const pathname = usePathname();

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  React.useEffect(() => {
    setOpen(false);
  }, [pathname]);

  const segments = pathname.split("/").filter(Boolean);

  return (
    <>
      <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-line bg-background/85 px-4 backdrop-blur sm:px-6 lg:px-10">
        <button
          onClick={() =>
            window.dispatchEvent(new CustomEvent("rl:toggleNav"))
          }
          className="rounded-md p-1.5 text-muted hover:bg-black/5 hover:text-foreground lg:hidden"
          aria-label="Open menu"
        >
          <Menu className="h-5 w-5" />
        </button>
        <nav className="flex min-w-0 flex-1 items-center gap-1.5 text-sm">
          {segments.length === 0 ? (
            <span className="text-muted">Home</span>
          ) : (
            segments.map((seg, i) => {
              const href = "/" + segments.slice(0, i + 1).join("/");
              const last = i === segments.length - 1;
              return (
                <React.Fragment key={i}>
                  {i > 0 && (
                    <ChevronRight className="h-3.5 w-3.5 text-muted/60" />
                  )}
                  {last ? (
                    <span className="font-medium text-foreground">
                      {humanize(seg)}
                    </span>
                  ) : (
                    <Link
                      href={href}
                      className="text-muted hover:text-foreground"
                    >
                      {humanize(seg)}
                    </Link>
                  )}
                </React.Fragment>
              );
            })
          )}
        </nav>
        <button
          onClick={() => setOpen(true)}
          className="flex items-center gap-2 rounded-lg border border-line bg-surface px-3 py-1.5 text-xs text-muted shadow-sm transition-colors hover:border-zinc-400 hover:text-foreground"
        >
          <Search className="h-3.5 w-3.5" />
          <span>Search</span>
          <span className="ml-3 hidden items-center gap-1 rounded border border-line bg-background px-1.5 py-0.5 font-mono text-[10px] text-muted sm:flex">
            ⌘K
          </span>
        </button>
      </header>

      {open && <CommandPalette onClose={() => setOpen(false)} />}
    </>
  );
}

function CommandPalette({ onClose }: { onClose: () => void }) {
  const [q, setQ] = React.useState("");
  const [results, setResults] = React.useState<Result[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [active, setActive] = React.useState(0);
  const router = useRouter();
  const inputRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    inputRef.current?.focus();
  }, []);

  React.useEffect(() => {
    if (q.trim().length < 2) {
      setResults([]);
      return;
    }
    const ctl = new AbortController();
    const t = setTimeout(async () => {
      setLoading(true);
      try {
        const r = await fetch(
          `/api/search?q=${encodeURIComponent(q.trim())}`,
          { signal: ctl.signal },
        );
        const data = await r.json();
        setResults(data.results ?? []);
        setActive(0);
      } catch {
        /* abort */
      } finally {
        setLoading(false);
      }
    }, 120);
    return () => {
      ctl.abort();
      clearTimeout(t);
    };
  }, [q]);

  function navigate(href: string) {
    router.push(href);
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 px-4 pt-[15vh] backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-line bg-surface shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-line px-4">
          <Search className="h-4 w-4 text-muted" />
          <input
            ref={inputRef}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") onClose();
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setActive((a) => Math.min(results.length - 1, a + 1));
              }
              if (e.key === "ArrowUp") {
                e.preventDefault();
                setActive((a) => Math.max(0, a - 1));
              }
              if (e.key === "Enter" && results[active]) {
                e.preventDefault();
                navigate(results[active].href);
              }
            }}
            placeholder="Search leads, clients, itineraries, invoices…"
            className="h-14 flex-1 bg-transparent text-sm outline-none placeholder:text-muted"
          />
          <span className="rounded border border-line bg-background px-1.5 py-0.5 font-mono text-[10px] text-muted">
            ESC
          </span>
        </div>

        <div className="max-h-[55vh] overflow-y-auto py-1">
          {q.trim().length < 2 && (
            <div className="px-4 py-8 text-center text-sm text-muted">
              Type at least 2 characters to search across everything.
            </div>
          )}
          {q.trim().length >= 2 && !loading && results.length === 0 && (
            <div className="px-4 py-8 text-center text-sm text-muted">
              No matches for &ldquo;{q}&rdquo;.
            </div>
          )}
          {results.length > 0 && (
            <ResultGroups
              results={results}
              activeIdx={active}
              onHover={setActive}
              onPick={navigate}
            />
          )}
        </div>

        <div className="flex items-center justify-between border-t border-line bg-background/60 px-4 py-2 text-[11px] text-muted">
          <div className="flex items-center gap-3">
            <Hint label="↑↓">navigate</Hint>
            <Hint label={<CornerDownLeft className="h-2.5 w-2.5" />}>
              open
            </Hint>
          </div>
          <span>{loading ? "Searching…" : `${results.length} results`}</span>
        </div>
      </div>
    </div>
  );
}

function Hint({
  label,
  children,
}: {
  label: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <span className="flex items-center gap-1">
      <span className="rounded border border-line bg-surface px-1.5 py-0.5 font-mono text-[10px] text-foreground">
        {label}
      </span>
      {children}
    </span>
  );
}

function ResultGroups({
  results,
  activeIdx,
  onHover,
  onPick,
}: {
  results: Result[];
  activeIdx: number;
  onHover: (i: number) => void;
  onPick: (href: string) => void;
}) {
  // Preserve original order to keep arrow-key index consistent.
  const groups = new Map<Result["kind"], { res: Result; idx: number }[]>();
  results.forEach((r, idx) => {
    const arr = groups.get(r.kind) ?? [];
    arr.push({ res: r, idx });
    groups.set(r.kind, arr);
  });

  return (
    <>
      {[...groups.entries()].map(([kind, items]) => {
        const Meta = KIND_META[kind];
        const Icon = Meta.icon;
        return (
          <div key={kind} className="py-1.5">
            <div className="px-4 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted">
              {Meta.label}
            </div>
            {items.map(({ res, idx }) => (
              <button
                key={res.id}
                onMouseEnter={() => onHover(idx)}
                onClick={() => onPick(res.href)}
                className={`flex w-full items-center gap-3 px-4 py-2 text-left text-sm ${
                  idx === activeIdx
                    ? "bg-brand-tint/50 text-foreground"
                    : "text-foreground hover:bg-background/60"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0 text-muted" />
                <span className="truncate">
                  <span className="font-medium">{res.title}</span>
                  {res.subtitle && (
                    <span className="ml-2 text-xs text-muted">
                      {res.subtitle}
                    </span>
                  )}
                </span>
                {idx === activeIdx && (
                  <CornerDownLeft className="ml-auto h-3.5 w-3.5 text-brand" />
                )}
              </button>
            ))}
          </div>
        );
      })}
    </>
  );
}
