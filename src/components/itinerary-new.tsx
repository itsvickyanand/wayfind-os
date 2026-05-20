"use client";

import { useEffect, useState } from "react";
import { useFormStatus } from "react-dom";
import {
  Card,
  Input,
  Select,
  Textarea,
  Field,
  Button,
} from "@/components/ui";

// Live elapsed-time timer + staged progress hints. Sonnet 4.6 generation
// typically takes 25-45s; we annotate each phase so the curator knows the
// app isn't dead.
function AiSubmitButton({ label }: { label: string }) {
  const { pending } = useFormStatus();
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    if (!pending) {
      setElapsed(0);
      return;
    }
    const t0 = Date.now();
    const id = setInterval(() => setElapsed(Math.floor((Date.now() - t0) / 1000)), 250);
    return () => clearInterval(id);
  }, [pending]);

  const phase =
    elapsed < 5
      ? "Sending your brief to the AI…"
      : elapsed < 25
        ? "Designing day-by-day plan with the master catalogue…"
        : elapsed < 45
          ? "Composing the storyline and signature moments…"
          : elapsed < 90
            ? "Almost there — finalising flight & restaurant picks…"
            : "Still going. If this passes ~110s the request will time out.";

  if (!pending) {
    return (
      <Button type="submit" disabled={pending}>
        {label}
      </Button>
    );
  }

  return (
    <div className="space-y-3">
      <Button type="submit" disabled className="w-full">
        Working… {elapsed}s elapsed
      </Button>
      <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
        <div className="font-medium">{phase}</div>
        <div className="mt-1 text-amber-800/80">
          Typical generation: 25–45 seconds. We&rsquo;ll redirect to the
          itinerary the moment it&rsquo;s ready, or show a clear error if
          anything goes wrong.
        </div>
      </div>
    </div>
  );
}

function SubmitButton({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending}>
      {pending ? "Working…" : label}
    </Button>
  );
}

export function ItineraryNew({
  leads,
  destinations,
  aiAction,
  manualAction,
}: {
  leads: { id: string; label: string }[];
  destinations: { id: string; name: string }[];
  aiAction: (fd: FormData) => Promise<void>;
  manualAction: (fd: FormData) => Promise<void>;
}) {
  const [mode, setMode] = useState<"ai" | "manual">("ai");

  return (
    <div className="max-w-2xl">
      <div className="mb-4 flex gap-2">
        <button
          onClick={() => setMode("ai")}
          className={`rounded-md px-4 py-2 text-sm font-medium ${
            mode === "ai"
              ? "bg-brand text-white"
              : "border border-zinc-300 bg-white text-zinc-600"
          }`}
        >
          Mode A · Free-Text AI
        </button>
        <button
          onClick={() => setMode("manual")}
          className={`rounded-md px-4 py-2 text-sm font-medium ${
            mode === "manual"
              ? "bg-brand text-white"
              : "border border-zinc-300 bg-white text-zinc-600"
          }`}
        >
          Mode B · Master-Fed
        </button>
      </div>

      <Card>
        {mode === "ai" ? (
          <form action={aiAction} className="space-y-4">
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
            <AiSubmitButton label="Generate with AI" />
          </form>
        ) : (
          <form action={manualAction} className="space-y-4">
            <Field label="Lead">
              <Select name="leadId" required>
                {leads.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Title">
              <Input name="title" defaultValue="Custom Itinerary" />
            </Field>
            <Field label="Primary Destination">
              <Select name="destinationId">
                <option value="">— Select —</option>
                {destinations.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Number of Days">
              <Input name="dayCount" type="number" min={1} defaultValue={3} />
            </Field>
            <SubmitButton label="Create Itinerary" />
          </form>
        )}
      </Card>
    </div>
  );
}
