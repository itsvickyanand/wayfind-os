"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Card, Input, Select, Textarea, Field, Button } from "@/components/ui";

type PhaseEvent = { name: string; detail?: string };
type IssuesEvent = { count: number; errors: number };
type ResultEvent = {
  itineraryId: string;
  redirectTo: string;
  passed: boolean;
  issues: number;
};
type ErrorEvent = { message: string; code?: string };

const PHASE_COPY: Record<string, { label: string; ord: number }> = {
  context: { label: "Loading lead & traveller context", ord: 1 },
  ai: { label: "Claude is drafting the itinerary", ord: 2 },
  validate: { label: "Validating against the catalogue", ord: 3 },
  persist: { label: "Saving itinerary, stays & day plans", ord: 4 },
  pricing: { label: "Pricing with markup + season + age bands", ord: 5 },
  finalise: { label: "Advancing CRM stage, recording audit log", ord: 6 },
};
const TOTAL_PHASES = 6;

/**
 * Streaming itinerary form. POSTs the form data to the SSE endpoint, then
 * reads phase / progress / result events from the response body. Replaces
 * the original <form action> path so the loader reflects real server work
 * rather than a fake timer.
 */
export function ItineraryStreamForm({
  leads,
}: {
  leads: { id: string; label: string }[];
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [phase, setPhase] = useState<PhaseEvent | null>(null);
  const [issues, setIssues] = useState<IssuesEvent | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [completedOrds, setCompletedOrds] = useState<number[]>([]);
  const abortRef = useRef<AbortController | null>(null);

  // Live elapsed timer
  useEffect(() => {
    if (!pending) {
      setElapsed(0);
      return;
    }
    const t0 = Date.now();
    const id = window.setInterval(
      () => setElapsed(Math.floor((Date.now() - t0) / 1000)),
      250,
    );
    return () => window.clearInterval(id);
  }, [pending]);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending) return;
    setPending(true);
    setPhase(null);
    setIssues(null);
    setErrorMsg(null);
    setCompletedOrds([]);

    const fd = new FormData(e.currentTarget);
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const res = await fetch("/api/itineraries/generate-stream", {
        method: "POST",
        body: fd,
        signal: controller.signal,
      });
      if (!res.ok || !res.body) {
        setErrorMsg(`Server error ${res.status}`);
        setPending(false);
        return;
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });

        // Parse SSE frames separated by \n\n
        let idx;
        while ((idx = buf.indexOf("\n\n")) !== -1) {
          const frame = buf.slice(0, idx);
          buf = buf.slice(idx + 2);
          const parsed = parseSseFrame(frame);
          if (!parsed) continue;
          handleEvent(parsed.event, parsed.data);
        }
      }
    } catch (err) {
      if ((err as { name?: string })?.name === "AbortError") {
        setErrorMsg("Generation cancelled.");
      } else {
        setErrorMsg(
          err instanceof Error ? err.message : "Connection lost during generation.",
        );
      }
    } finally {
      setPending(false);
      abortRef.current = null;
    }
  }

  function handleEvent(event: string, data: unknown) {
    if (event === "phase") {
      const p = data as PhaseEvent;
      setPhase(p);
      const ord = PHASE_COPY[p.name]?.ord;
      if (ord) {
        setCompletedOrds((prev) =>
          prev.includes(ord - 1) || ord === 1 ? Array.from(new Set([...prev, ord - 1])) : prev,
        );
      }
    } else if (event === "issues") {
      setIssues(data as IssuesEvent);
    } else if (event === "result") {
      const r = data as ResultEvent;
      // Mark all phases complete just before navigating away
      setCompletedOrds([1, 2, 3, 4, 5, 6]);
      // Tiny pause so the user sees the green tick on the last phase
      setTimeout(() => router.push(r.redirectTo), 350);
    } else if (event === "error") {
      const e = data as ErrorEvent;
      // Friendlier copy for known error codes Anthropic returns.
      const friendlier = e.message.includes("rate_limit_error")
        ? "Anthropic rate-limit hit (10,000 input tokens/minute). Wait ~60 seconds and try again — or check your existing itineraries; the previous run may have already saved."
        : e.message.includes("credit_balance_too_low")
          ? "Your Anthropic workspace is out of credit. Top up at console.anthropic.com/settings/billing."
          : e.message;
      setErrorMsg(friendlier);
      if (e.code === "ai_not_configured") {
        setTimeout(() => router.push("/admin/settings?ai=missing"), 1200);
      }
    }
  }

  const pctComplete = Math.min(
    95,
    Math.round((completedOrds.length / TOTAL_PHASES) * 100),
  );

  return (
    <Card>
      <form onSubmit={onSubmit} className="space-y-4">
        <Field label="Lead">
          <Select name="leadId" required>
            {leads.map((l) => (
              <option key={l.id} value={l.id}>
                {l.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Client Brief (natural language)">
          <Textarea
            name="brief"
            rows={5}
            required
            placeholder="Family of 4 with 2 kids under 10, 7 days in Switzerland and Paris, mid-range budget, snow activities and Disneyland, vegetarian food preferred"
          />
        </Field>
        <Field label="Target Days (optional)">
          <Input name="days" type="number" min={1} placeholder="7" />
        </Field>
        <Field label="Departure Date (optional — unlocks seasonality + festival rules)">
          <Input name="departureDate" type="date" />
        </Field>

        {!pending && !errorMsg && (
          <Button type="submit">Generate with AI</Button>
        )}

        {pending && (
          <div className="space-y-3">
            <Button type="submit" disabled className="w-full">
              Working… {elapsed}s elapsed
            </Button>
            <ProgressPanel
              phase={phase}
              issues={issues}
              completedOrds={completedOrds}
              pct={pctComplete}
            />
          </div>
        )}

        {errorMsg && (
          <div className="space-y-3">
            <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
              <div className="font-medium">Generation failed</div>
              <div className="mt-1">{errorMsg}</div>
            </div>
            <Button type="submit">Try again</Button>
          </div>
        )}
      </form>
    </Card>
  );
}

function ProgressPanel({
  phase,
  issues,
  completedOrds,
  pct,
}: {
  phase: PhaseEvent | null;
  issues: IssuesEvent | null;
  completedOrds: number[];
  pct: number;
}) {
  const phases = Object.entries(PHASE_COPY)
    .map(([name, v]) => ({ name, ...v }))
    .sort((a, b) => a.ord - b.ord);
  return (
    <div className="space-y-3 rounded-lg border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
      <div className="flex items-center justify-between">
        <div className="text-sm font-medium">
          {phase ? phases.find((p) => p.name === phase.name)?.label ?? "Working…" : "Working…"}
        </div>
        <div className="text-[11px] text-amber-800/70">{pct}%</div>
      </div>
      {phase?.detail && (
        <div className="text-amber-800/80">{phase.detail}</div>
      )}
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-amber-200/60">
        <div
          className="h-full bg-amber-600 transition-all duration-500 ease-out"
          style={{ width: `${pct}%` }}
        />
      </div>
      <ol className="space-y-1.5">
        {phases.map((p) => {
          const done = completedOrds.includes(p.ord);
          const active = phase?.name === p.name && !done;
          return (
            <li
              key={p.name}
              className={`flex items-center gap-2 text-[11px] ${
                done
                  ? "text-amber-800/70"
                  : active
                    ? "font-medium text-amber-900"
                    : "text-amber-800/50"
              }`}
            >
              <span
                className={`inline-flex h-4 w-4 items-center justify-center rounded-full text-[10px] ${
                  done
                    ? "bg-amber-700 text-amber-50"
                    : active
                      ? "bg-amber-600 text-amber-50"
                      : "border border-amber-300 bg-white text-amber-600"
                }`}
              >
                {done ? "✓" : p.ord}
              </span>
              <span>{p.label}</span>
            </li>
          );
        })}
      </ol>
      {issues && (
        <div className="rounded-md border border-amber-300 bg-amber-100 px-3 py-2 text-[11px] text-amber-900">
          Validation: {issues.errors} error{issues.errors === 1 ? "" : "s"} ·{" "}
          {issues.count - issues.errors} warning
          {issues.count - issues.errors === 1 ? "" : "s"}
        </div>
      )}
    </div>
  );
}

function parseSseFrame(frame: string): { event: string; data: unknown } | null {
  let event = "message";
  const dataLines: string[] = [];
  for (const line of frame.split("\n")) {
    if (line.startsWith("event:")) event = line.slice(6).trim();
    else if (line.startsWith("data:")) dataLines.push(line.slice(5).trim());
  }
  if (!dataLines.length) return null;
  try {
    return { event, data: JSON.parse(dataLines.join("\n")) };
  } catch {
    return null;
  }
}
