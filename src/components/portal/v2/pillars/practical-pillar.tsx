"use client";

import { Plane } from "lucide-react";
import { AiSuggestButton } from "@/components/portal/ai-suggest";
import type { RefineResult, RefineSection } from "@/lib/ai-refine";

type FlightSuggestion = {
  leg: string;
  carrier: string;
  flightNumber: string;
  depart: string;
  arrive: string;
  durationHrs?: number;
  note?: string;
};

type DestinationNote = {
  name: string;
  weather?: string;
  currency?: string;
  voltage?: string;
  language?: string;
  timezone?: string;
  emergency?: string;
  customs?: string;
};

type SupplierBooking = {
  // Mirrors the Props.supplierBookings shape in portal-app.tsx
  service: string;
  supplierName: string;
  confirmationNumber: string | null;
  status: string;
  fromDate: string | null;
  toDate: string | null;
};

/**
 * R2 — Practical pillar.
 *
 * Everything the client needs to actually execute the trip: flight legs,
 * visa rules, what to pack, currency, plugs, language basics, emergency
 * contacts. Lives separately from the editorial story so it can be
 * scanned without scrolling through prose.
 */
export function PracticalPillar({
  token,
  flightSuggestions,
  preDepartureChecklist,
  destinationNotes,
  supplierBookings,
  daysUntilDeparture,
  refineSuggestion,
}: {
  token: string;
  flightSuggestions: FlightSuggestion[];
  preDepartureChecklist: string[];
  destinationNotes: DestinationNote[];
  supplierBookings: SupplierBooking[];
  daysUntilDeparture: number | null;
  refineSuggestion?: (
    token: string,
    section: RefineSection,
    userInstruction: string,
    dayNumber?: number,
  ) => Promise<RefineResult>;
}) {
  return (
    <div className="space-y-12">
      <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-3xl">
          <div className="text-[10px] font-semibold uppercase tracking-[0.32em] text-muted">
            Travel logistics
          </div>
          <h2 className="mt-1 font-display text-3xl font-semibold text-foreground sm:text-4xl">
            Practical
          </h2>
          <p className="mt-2 text-sm text-muted">
            {daysUntilDeparture !== null && daysUntilDeparture >= 0
              ? `${daysUntilDeparture} day${daysUntilDeparture === 1 ? "" : "s"} to departure — everything you need to get ready.`
              : "Flight details, visa rules, packing notes, and emergency contacts in one place."}
          </p>
        </div>
        {daysUntilDeparture !== null && daysUntilDeparture >= 0 && (
          <div className="shrink-0 rounded-2xl border border-line bg-surface px-5 py-3 text-right">
            <div className="font-display text-3xl font-semibold leading-none text-foreground">
              {daysUntilDeparture}
            </div>
            <div className="mt-1 text-[10px] uppercase tracking-wider text-muted">
              {daysUntilDeparture === 1 ? "Day until departure" : "Days until departure"}
            </div>
          </div>
        )}
      </header>

      {/* FLIGHTS */}
      {flightSuggestions.length > 0 && (
        <section>
          <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="font-display text-xl font-semibold text-foreground">
              Flights
            </h3>
            {refineSuggestion && (
              <AiSuggestButton
                token={token}
                section="flights"
                action={refineSuggestion}
                label="Refine flights"
              />
            )}
          </div>
          <p className="mb-4 text-sm text-muted">
            Suggested flights our curator recommends for this journey. We
            will book these on confirmation, or you can hold them privately.
          </p>
          <div
            className="grid gap-3"
            style={{
              gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
            }}
          >
            {flightSuggestions.map((f, i) => (
              <article
                key={i}
                className="rounded-2xl border border-line bg-surface p-5"
              >
                <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.22em] text-muted">
                  <Plane className="h-3 w-3" />
                  {f.leg}
                </div>
                <div className="mt-3 font-display text-xl text-foreground">
                  {f.carrier} {f.flightNumber}
                </div>
                <div className="mt-2 flex items-baseline gap-3 text-sm">
                  <span className="font-mono text-foreground">{f.depart}</span>
                  <span className="text-muted">→</span>
                  <span className="font-mono text-foreground">{f.arrive}</span>
                  {f.durationHrs ? (
                    <span className="text-xs text-muted">
                      · {f.durationHrs}h
                    </span>
                  ) : null}
                </div>
                {f.note && (
                  <p className="mt-3 text-xs italic text-muted">{f.note}</p>
                )}
              </article>
            ))}
          </div>
        </section>
      )}

      {/* CONFIRMATIONS (supplier bookings) */}
      {supplierBookings.length > 0 && (
        <section>
          <div className="mb-1 flex items-baseline justify-between gap-3">
            <h3 className="font-display text-xl font-semibold text-foreground">
              Confirmations
            </h3>
            <span className="text-[11px] uppercase tracking-[0.18em] text-muted">
              {supplierBookings.length} item
              {supplierBookings.length === 1 ? "" : "s"}
            </span>
          </div>
          <p className="text-sm text-muted">
            Reservations your curator has secured. Statuses update as
            vendors respond.
          </p>
          <ul
            className="mt-4 grid gap-2"
            style={{
              gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
            }}
          >
            {supplierBookings.map((b, i) => (
              <li
                key={i}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-surface px-4 py-3 text-sm"
              >
                <div>
                  <div className="font-medium text-foreground">
                    {b.supplierName}
                  </div>
                  <div className="text-[11px] uppercase tracking-wider text-muted">
                    {b.service}
                    {b.fromDate && b.toDate
                      ? ` · ${formatDate(b.fromDate)} → ${formatDate(b.toDate)}`
                      : ""}
                  </div>
                </div>
                <div className="text-right">
                  <div
                    className={`text-[11px] uppercase tracking-wider ${
                      b.status === "confirmed"
                        ? "text-emerald-700"
                        : b.status === "cancelled"
                          ? "text-rose-700"
                          : "text-muted"
                    }`}
                  >
                    {b.status}
                  </div>
                  {b.confirmationNumber && (
                    <div className="font-mono text-[11px] text-muted">
                      {b.confirmationNumber}
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* BEFORE YOU FLY */}
      {preDepartureChecklist.length > 0 && (
        <section>
          <div className="mb-1 flex items-baseline justify-between gap-3">
            <h3 className="font-display text-xl font-semibold text-foreground">
              Before you fly
            </h3>
            <span className="text-[11px] uppercase tracking-[0.18em] text-muted">
              {preDepartureChecklist.length} item
              {preDepartureChecklist.length === 1 ? "" : "s"}
            </span>
          </div>
          <p className="text-sm text-muted">
            A short list of things to confirm before you travel.
          </p>
          <ul
            className="mt-4 grid gap-2 text-sm text-foreground/85"
            style={{
              gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
            }}
          >
            {preDepartureChecklist.map((item, i) => (
              <li
                key={i}
                className="flex items-start gap-2.5 rounded-lg border border-line bg-surface px-4 py-3"
              >
                <span className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-line text-[10px] text-muted">
                  {i + 1}
                </span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* DESTINATION NOTES — currency / language / weather / emergency */}
      {destinationNotes.length > 0 && (
        <section>
          <div className="mb-1 flex items-baseline justify-between gap-3">
            <h3 className="font-display text-xl font-semibold text-foreground">
              Good to know
            </h3>
            <span className="text-[11px] uppercase tracking-[0.18em] text-muted">
              Per destination
            </span>
          </div>
          <p className="text-sm text-muted">
            Currency, plugs, language, customs, and emergency numbers per
            destination.
          </p>
          {/* Auto-fit so a single destination card naturally fills the row;
              two destinations sit side-by-side; three or more wrap into a
              3-col grid. Cards have a 320px floor so they never compress. */}
          <div
            className="mt-4 grid gap-4"
            style={{
              gridTemplateColumns:
                "repeat(auto-fit, minmax(320px, 1fr))",
            }}
          >
            {destinationNotes.map((d, i) => (
              <article
                key={i}
                className="rounded-2xl border border-line bg-surface p-6"
              >
                <div className="font-display text-lg font-semibold text-foreground">
                  {d.name}
                </div>
                {/* When this card has the room (single destination → full
                    width), break the note rows into a multi-column layout
                    so we don't leave a tall sliver on the right. */}
                <dl
                  className={
                    destinationNotes.length === 1
                      ? "mt-4 grid grid-cols-1 gap-x-8 gap-y-3 text-sm sm:grid-cols-2 lg:grid-cols-3"
                      : "mt-3 space-y-2 text-sm"
                  }
                >
                  {d.weather && (
                    <NoteRow label="Weather" value={d.weather} />
                  )}
                  {d.currency && (
                    <NoteRow label="Currency" value={d.currency} />
                  )}
                  {d.language && (
                    <NoteRow label="Language" value={d.language} />
                  )}
                  {d.timezone && (
                    <NoteRow label="Timezone" value={d.timezone} />
                  )}
                  {d.voltage && (
                    <NoteRow label="Plugs / voltage" value={d.voltage} />
                  )}
                  {d.customs && (
                    <NoteRow label="Customs" value={d.customs} />
                  )}
                  {d.emergency && (
                    <NoteRow label="Emergency" value={d.emergency} />
                  )}
                </dl>
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function NoteRow({ label, value }: { label: string; value: string }) {
  return (
    // Stacked label-above-value layout. Works in any container width:
    //   • single-column dl → label sits above value, full text wraps
    //   • multi-column dl → each row reads as a cell with its own label
    <div className="break-inside-avoid">
      <dt className="text-[11px] font-medium uppercase tracking-wider text-muted">
        {label}
      </dt>
      <dd className="mt-1 text-[14px] leading-relaxed text-foreground/85">
        {value}
      </dd>
    </div>
  );
}

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
    });
  } catch {
    return iso.slice(0, 10);
  }
}
