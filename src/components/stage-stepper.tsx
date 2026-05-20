import { STAGE_LABEL } from "@/lib/crm";

// Active pipeline (excluding terminal lost/cold). Lost/cold rendered as a tag.
const PIPELINE = [
  "new_inquiry",
  "qualified",
  "itinerary_shared",
  "quotation_sent",
  "negotiation",
  "booking_confirmed",
  "trip_completed",
];

export function StageStepper({ current }: { current: string }) {
  const isTerminal = current === "lost" || current === "cold";
  const idx = isTerminal ? -1 : PIPELINE.indexOf(current);

  return (
    <div className="overflow-x-auto">
      <ol className="flex min-w-max items-center gap-0 py-2">
        {PIPELINE.map((st, i) => {
          const done = idx > i;
          const active = idx === i;
          const future = idx < i;
          const dot = done
            ? "bg-brand text-white"
            : active
              ? "bg-brand text-white ring-4 ring-brand/20"
              : "bg-line text-muted";
          const conn = i < PIPELINE.length - 1;
          return (
            <li key={st} className="flex items-center">
              <div className="flex flex-col items-center">
                <span
                  className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold ${dot}`}
                >
                  {done ? "✓" : i + 1}
                </span>
                <span
                  className={`mt-1.5 text-[10px] font-medium uppercase tracking-wider ${
                    active
                      ? "text-brand"
                      : future
                        ? "text-muted/60"
                        : "text-muted"
                  }`}
                >
                  {STAGE_LABEL[st]}
                </span>
              </div>
              {conn && (
                <span
                  className={`mx-2 mb-5 h-px w-12 ${
                    done ? "bg-brand" : "bg-line"
                  }`}
                />
              )}
            </li>
          );
        })}
        {isTerminal && (
          <li className="ml-4 mb-5">
            <span className="rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-medium uppercase tracking-wider text-red-700 ring-1 ring-inset ring-red-200">
              {STAGE_LABEL[current]}
            </span>
          </li>
        )}
      </ol>
    </div>
  );
}

