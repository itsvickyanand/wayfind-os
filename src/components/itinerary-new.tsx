"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import {
  Card,
  Input,
  Select,
  Field,
  Button,
} from "@/components/ui";
import { ItineraryStreamForm } from "@/components/itinerary-stream-form";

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

      {mode === "ai" ? (
        // Streaming form: posts to /api/itineraries/generate-stream and
        // renders live phase progress instead of a fake timer. Self-cards.
        <ItineraryStreamForm leads={leads} />
      ) : (
        <Card>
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
        </Card>
      )}
    </div>
  );
}
