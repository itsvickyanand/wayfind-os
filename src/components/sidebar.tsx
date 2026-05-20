"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  UserRound,
  MapPin,
  Hotel,
  Ticket,
  Bus,
  CalendarDays,
  History,
  UtensilsCrossed,
  StampIcon,
  Percent,
  Building2,
  Route,
  FileText,
  BarChart3,
  LineChart,
  Receipt,
  ClipboardList,
  KanbanSquare,
  ShieldCheck,
  Settings,
  Sparkles,
  Quote,
  Bell,
  LogOut,
  X,
  type LucideIcon,
} from "lucide-react";
import { NAV } from "@/lib/nav";
import { hasPermission } from "@/lib/rbac";
import { logoutAction } from "@/app/login/actions";
import { cn } from "@/components/ui";

const ICONS: Record<string, LucideIcon> = {
  "/dashboard": LayoutDashboard,
  "/crm/leads": Users,
  "/crm/clients": UserRound,
  "/masters/destinations": MapPin,
  "/masters/hotels": Hotel,
  "/masters/activities": Ticket,
  "/masters/transport": Bus,
  "/masters/meal-plans": UtensilsCrossed,
  "/masters/visa": StampIcon,
  "/masters/markup": Percent,
  "/masters/vendors": Building2,
  "/itineraries": Route,
  "/quotations": FileText,
  "/executive": LineChart,
  "/reports": BarChart3,
  "/invoices": Receipt,
  "/bookings": ClipboardList,
  "/bookings/calendar": CalendarDays,
  "/tasks": KanbanSquare,
  "/vendors/payouts": Receipt,
  "/admin/users": Users,
  "/admin/roles": ShieldCheck,
  "/admin/audit": History,
  "/admin/settings": Settings,
  "/admin/brand": Sparkles,
  "/admin/terms": FileText,
  "/admin/testimonials": Quote,
  "/masters/doc-templates": FileText,
  "/masters/travel-seasons": CalendarDays,
};

export function Sidebar({
  permissions,
  name,
  roles,
  unread,
}: {
  permissions: string[];
  name: string;
  roles: string[];
  unread: number;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onToggle = () => setOpen((v) => !v);
    window.addEventListener("rl:toggleNav", onToggle);
    return () => window.removeEventListener("rl:toggleNav", onToggle);
  }, []);

  // Close after navigating (mobile).
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  const initials = name
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <>
      {open && (
        <div
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-30 bg-black/40 backdrop-blur-sm lg:hidden"
          aria-hidden
        />
      )}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-sidebar text-sidebar-muted transition-transform duration-200 lg:static lg:translate-x-0",
          open ? "translate-x-0" : "-translate-x-full lg:translate-x-0",
        )}
      >
      <div className="flex items-center gap-3 px-5 py-5">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand font-display text-lg font-bold text-white">
          R
        </div>
        <div className="min-w-0 flex-1">
          <div className="font-display text-lg font-semibold leading-none text-white">
            RedLetter OS
          </div>
          <div className="mt-1 text-[11px] tracking-wide text-sidebar-muted">
            Red Letter Holidays
          </div>
        </div>
        <button
          onClick={() => setOpen(false)}
          className="rounded-md p-1.5 text-white/40 hover:bg-white/10 hover:text-white lg:hidden"
          aria-label="Close menu"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-2">
        {NAV.map((group) => {
          const visible = group.items.filter(
            (i) => !i.perm || hasPermission(permissions, i.perm),
          );
          if (visible.length === 0) return null;
          return (
            <div key={group.title} className="mb-5">
              <div className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-white/35">
                {group.title}
              </div>
              {visible.map((item) => {
                const active =
                  pathname === item.href ||
                  pathname.startsWith(item.href + "/");
                const Icon = ICONS[item.href] ?? LayoutDashboard;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "group relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors",
                      active
                        ? "bg-white/10 font-medium text-white"
                        : "text-sidebar-muted hover:bg-white/5 hover:text-white",
                    )}
                  >
                    {active && (
                      <span className="absolute left-0 top-1/2 h-5 w-0.5 -translate-y-1/2 rounded-full bg-brand" />
                    )}
                    <Icon
                      className={cn(
                        "h-4 w-4 shrink-0",
                        active
                          ? "text-brand"
                          : "text-white/40 group-hover:text-white/70",
                      )}
                    />
                    {item.label}
                  </Link>
                );
              })}
            </div>
          );
        })}
      </nav>

      <Link
        href="/notifications"
        className={cn(
          "mx-3 mb-2 flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors",
          pathname === "/notifications"
            ? "bg-white/10 font-medium text-white"
            : "text-sidebar-muted hover:bg-white/5 hover:text-white",
        )}
      >
        <Bell className="h-4 w-4 text-white/40" />
        <span className="flex-1">Notifications</span>
        {unread > 0 && (
          <span className="rounded-full bg-brand px-2 py-0.5 text-[11px] font-semibold text-white">
            {unread}
          </span>
        )}
      </Link>

      <div className="flex items-center gap-3 border-t border-white/10 px-4 py-4">
        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-xs font-semibold text-white">
          {initials}
        </div>
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-medium text-white">
            {name}
          </div>
          <div className="truncate text-[11px] text-sidebar-muted">
            {roles.join(", ")}
          </div>
        </div>
        <form action={logoutAction}>
          <button
            title="Sign out"
            className="rounded-md p-1.5 text-white/40 transition-colors hover:bg-white/10 hover:text-white"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </form>
      </div>
    </aside>
    </>
  );
}
