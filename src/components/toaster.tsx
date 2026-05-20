"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { CheckCircle2, Info, AlertTriangle, XCircle } from "lucide-react";

type Toast = {
  id: number;
  message: string;
  tone: "success" | "info" | "error" | "warning";
};

const TONE_STYLES: Record<Toast["tone"], string> = {
  success: "border-green-200 bg-white text-foreground",
  info: "border-line bg-white text-foreground",
  warning: "border-amber-200 bg-white text-foreground",
  error: "border-red-200 bg-white text-foreground",
};

const TONE_ICONS: Record<Toast["tone"], React.ElementType> = {
  success: CheckCircle2,
  info: Info,
  warning: AlertTriangle,
  error: XCircle,
};

const TONE_ACCENT: Record<Toast["tone"], string> = {
  success: "text-green-600",
  info: "text-sky-600",
  warning: "text-amber-600",
  error: "text-red-600",
};

export function Toaster() {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const pathname = usePathname();
  const idRef = useRef(0);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/toast", { cache: "no-store" })
      .then((r) => r.json())
      .then((t) => {
        if (cancelled || !t) return;
        const next: Toast = { id: ++idRef.current, message: t.message, tone: t.tone };
        setToasts((arr) => [...arr, next]);
        setTimeout(() => {
          setToasts((arr) => arr.filter((x) => x.id !== next.id));
        }, 3500);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [pathname]);

  return (
    <div className="pointer-events-none fixed bottom-5 right-5 z-50 flex flex-col items-end gap-2">
      {toasts.map((t) => {
        const Icon = TONE_ICONS[t.tone];
        return (
          <div
            key={t.id}
            className={`pointer-events-auto flex max-w-sm items-start gap-2.5 rounded-xl border px-4 py-3 shadow-[0_18px_46px_-22px_rgba(26,23,20,0.35)] ${TONE_STYLES[t.tone]} rl-fade-up`}
          >
            <Icon className={`h-4 w-4 shrink-0 ${TONE_ACCENT[t.tone]}`} />
            <span className="text-sm">{t.message}</span>
          </div>
        );
      })}
    </div>
  );
}
