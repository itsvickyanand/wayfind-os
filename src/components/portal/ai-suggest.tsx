"use client";

import { useState, useTransition } from "react";
import type {
  RefineResult,
  RefineSection,
} from "@/lib/ai-refine";

type SuggestAction = (
  token: string,
  section: RefineSection,
  userInstruction: string,
  dayNumber?: number,
) => Promise<RefineResult>;

/**
 * Compact "AI Suggest" widget rendered alongside flight / restaurant /
 * external blocks on the portal. Collapsed by default — clicking the
 * button expands an input where the client can type a guiding instruction
 * ("vegetarian only", "earlier red-eye"), then we call the refinement
 * server action and render the result inline.
 */
export function AiSuggestButton({
  token,
  section,
  dayNumber,
  action,
  label,
}: {
  token: string;
  section: RefineSection;
  dayNumber?: number;
  action: SuggestAction;
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const [instruction, setInstruction] = useState("");
  const [result, setResult] = useState<RefineResult | null>(null);
  const [pending, startTransition] = useTransition();

  function trigger() {
    setResult(null);
    startTransition(async () => {
      const res = await action(token, section, instruction, dayNumber);
      setResult(res);
    });
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 rounded-full border border-brand/30 bg-brand/5 px-3 py-1 text-[11px] font-medium text-brand hover:bg-brand/10"
      >
        <span aria-hidden>✨</span>
        {label ?? "AI Suggest"}
      </button>
    );
  }

  return (
    <div className="mt-2 space-y-2 rounded-xl border border-brand/30 bg-brand/5 p-3 text-xs">
      <div className="flex items-center justify-between">
        <div className="font-medium text-brand">
          ✨ {label ?? "AI Suggest"}
        </div>
        <button
          type="button"
          onClick={() => {
            setOpen(false);
            setResult(null);
            setInstruction("");
          }}
          className="text-[11px] text-muted hover:text-foreground"
        >
          Close
        </button>
      </div>
      <textarea
        value={instruction}
        onChange={(e) => setInstruction(e.target.value)}
        placeholder={placeholderFor(section)}
        rows={2}
        disabled={pending}
        className="w-full rounded-md border border-line bg-background/80 px-3 py-2 text-xs text-foreground placeholder:text-muted focus:border-brand focus:outline-none"
      />
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={trigger}
          disabled={pending}
          className="rounded-full bg-brand px-3 py-1.5 text-[11px] font-medium text-white disabled:opacity-60"
        >
          {pending ? "Thinking…" : "Get suggestions"}
        </button>
        <span className="text-[10px] text-muted">
          Powered by Claude Haiku — takes ~10s
        </span>
      </div>

      {result && !result.ok && (
        <div className="rounded-md border border-rose-200 bg-rose-50 p-2 text-[11px] text-rose-800">
          {result.reason}
        </div>
      )}

      {result && result.ok && (
        <div className="space-y-2 rounded-md border border-line bg-background/60 p-2">
          {result.note && (
            <div className="text-[11px] italic text-muted">{result.note}</div>
          )}
          <ResultList result={result} />
          <div className="text-[10px] text-muted">
            Suggestions only — share with your curator to fold them into the
            itinerary.
          </div>
        </div>
      )}
    </div>
  );
}

function placeholderFor(section: RefineSection): string {
  switch (section) {
    case "flights":
      return "e.g. earlier morning landing, or red-eye only, or no layovers";
    case "restaurants":
      return "e.g. strictly vegetarian, more local, no fine dining";
    case "externals":
      return "e.g. find an in-villa private chef and a sound healer";
  }
}

function ResultList({ result }: { result: Extract<RefineResult, { ok: true }> }) {
  if (result.section === "flights") {
    return (
      <ul className="space-y-1.5">
        {result.items.map((f, i) => (
          <li key={i} className="text-[11px] text-foreground">
            <span className="font-semibold">{f.carrier} {f.flightNumber}</span>
            <span className="text-muted"> · {f.leg}</span>
            <div className="text-muted">
              Depart {f.depart} · Arrive {f.arrive}
              {f.durationHrs ? ` · ${f.durationHrs}h` : ""}
            </div>
            {f.note && <div className="italic text-muted">{f.note}</div>}
          </li>
        ))}
      </ul>
    );
  }
  if (result.section === "restaurants") {
    return (
      <ul className="space-y-1.5">
        {result.items.map((r, i) => (
          <li key={i} className="text-[11px] text-foreground">
            <span className="font-semibold">{r.name}</span>
            <span className="text-muted"> · {r.cuisine}
              {r.subArea ? ` · ${r.subArea}` : ""}
            </span>
            <div className="italic text-muted">{r.why}</div>
            {r.reservationNote && (
              <div className="text-[10px] uppercase tracking-wider text-muted">
                {r.reservationNote}
              </div>
            )}
          </li>
        ))}
      </ul>
    );
  }
  return (
    <ul className="space-y-1.5">
      {result.items.map((e, i) => (
        <li key={i} className="text-[11px] text-foreground">
          <span className="font-semibold capitalize">
            {e.type.replace(/_/g, " ")}
          </span>
          <span className="text-muted"> · {e.name}</span>
          {e.subArea && <span className="text-muted"> · {e.subArea}</span>}
          <div className="italic text-muted">{e.why}</div>
        </li>
      ))}
    </ul>
  );
}
