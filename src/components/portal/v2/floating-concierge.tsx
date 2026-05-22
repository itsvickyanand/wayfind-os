"use client";

import { useState, useEffect } from "react";

export type ConciergeMessage = {
  id: string;
  sender: "staff" | "client" | "curator";
  body: string;
  at: string; // ISO
};

/**
 * Bottom-right floating button that opens a panel with the message thread
 * and a single-line composer. Replaces the old "Refinements" + "Concierge"
 * tabs from the legacy tab nav. The thread itself reuses whatever existing
 * messages we already have on the portal.
 *
 * Quick-action chips above the composer pre-fill common requests so the
 * client doesn't have to type from scratch ("Change a hotel", "Add a day",
 * "Different activities", "Other").
 */
export function FloatingConcierge({
  curatorName,
  curatorInitials,
  messages,
  onSend,
}: {
  curatorName: string;
  curatorInitials: string;
  messages: ConciergeMessage[];
  onSend?: (body: string) => Promise<void> | void;
}) {
  const [open, setOpen] = useState(false);
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);

  // Lock scroll when panel is open on mobile
  useEffect(() => {
    if (typeof document === "undefined") return;
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  const quickActions = [
    "I'd like to change a hotel",
    "Can we add an extra day?",
    "Different activities please",
    "Question about the flights",
  ];

  async function submit(text?: string) {
    const value = (text ?? body).trim();
    if (!value || !onSend) return;
    setSending(true);
    try {
      await onSend(value);
      setBody("");
    } finally {
      setSending(false);
    }
  }

  return (
    <>
      {/* Floating launcher */}
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open concierge chat"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-full bg-foreground px-4 py-3 text-background shadow-lg hover:bg-foreground/90 sm:bottom-6 sm:right-6"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand text-[11px] font-semibold uppercase text-white">
            {curatorInitials}
          </span>
          <span className="text-xs font-medium">Your concierge</span>
        </button>
      )}

      {/* Panel */}
      {open && (
        <div className="fixed inset-0 z-50 sm:inset-auto sm:bottom-6 sm:right-6 sm:h-[600px] sm:max-h-[80vh] sm:w-[420px] sm:rounded-2xl sm:shadow-2xl">
          <div className="flex h-full flex-col bg-background sm:rounded-2xl">
            {/* Header */}
            <div className="flex items-center gap-3 border-b border-line px-4 py-3 sm:rounded-t-2xl">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-brand text-xs font-semibold uppercase text-white">
                {curatorInitials}
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-medium text-foreground">
                  {curatorName}
                </div>
                <div className="text-[11px] text-muted">
                  Usually replies within 2–3 hours
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-full p-1.5 text-muted hover:bg-surface hover:text-foreground"
                aria-label="Close"
              >
                <span className="block h-4 w-4 text-lg leading-none">×</span>
              </button>
            </div>

            {/* Thread */}
            <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
              {messages.length === 0 && (
                <div className="rounded-lg border border-dashed border-line bg-surface p-4 text-xs text-muted">
                  No messages yet. Say hello below — your curator will get
                  back within a few hours.
                </div>
              )}
              {messages.map((m) => {
                const fromClient = m.sender === "client";
                return (
                  <div
                    key={m.id}
                    className={`flex ${fromClient ? "justify-end" : "justify-start"}`}
                  >
                    <div
                      className={`max-w-[80%] rounded-2xl px-3.5 py-2 text-sm leading-snug ${
                        fromClient
                          ? "bg-brand text-white"
                          : "bg-surface text-foreground"
                      }`}
                    >
                      {m.body}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Quick actions */}
            <div className="border-t border-line px-4 py-2">
              <div className="flex flex-wrap gap-1.5">
                {quickActions.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => submit(q)}
                    disabled={sending || !onSend}
                    className="rounded-full border border-line bg-surface px-3 py-1 text-[11px] text-muted hover:bg-foreground hover:text-background disabled:opacity-50"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>

            {/* Composer */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                submit();
              }}
              className="flex items-end gap-2 border-t border-line p-3 sm:rounded-b-2xl"
            >
              <textarea
                value={body}
                onChange={(e) => setBody(e.target.value)}
                rows={1}
                placeholder="Type a message…"
                disabled={sending || !onSend}
                className="max-h-24 flex-1 resize-none rounded-xl border border-line bg-surface px-3 py-2 text-sm text-foreground placeholder:text-muted focus:border-brand focus:outline-none"
              />
              <button
                type="submit"
                disabled={sending || !body.trim() || !onSend}
                className="shrink-0 rounded-full bg-brand px-4 py-2 text-xs font-medium text-white disabled:opacity-50"
              >
                {sending ? "…" : "Send"}
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
