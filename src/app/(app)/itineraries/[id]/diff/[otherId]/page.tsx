import { notFound } from "next/navigation";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/session";
import { inr } from "@/lib/pricing";
import { PageHeader, Card, Badge } from "@/components/ui";

type DayItems = {
  activityIds?: string[];
  morning?: string;
  afternoon?: string;
  evening?: string;
  meals?: string;
  hotelName?: string;
  destinationName?: string;
};

function parseItems(s: string | null): DayItems {
  try {
    return s ? (JSON.parse(s) as DayItems) : {};
  } catch {
    return {};
  }
}

export default async function ItineraryDiff({
  params,
}: {
  params: Promise<{ id: string; otherId: string }>;
}) {
  const { id, otherId } = await params;
  await requirePermission("itinerary.create");

  const [a, b] = await Promise.all([
    prisma.itinerary.findUnique({
      where: { id: otherId },
      include: { days: { orderBy: { dayNumber: "asc" } } },
    }),
    prisma.itinerary.findUnique({
      where: { id },
      include: {
        days: { orderBy: { dayNumber: "asc" } },
        lead: { select: { contactName: true } },
      },
    }),
  ]);
  if (!a || !b) notFound();
  if (a.leadId !== b.leadId) notFound();

  const allHotelIds = [
    ...a.days.map((d) => d.hotelId),
    ...b.days.map((d) => d.hotelId),
  ].filter(Boolean) as string[];
  const allActIds = [
    ...a.days.flatMap((d) => parseItems(d.items).activityIds ?? []),
    ...b.days.flatMap((d) => parseItems(d.items).activityIds ?? []),
  ];
  const [hotels, activities] = await Promise.all([
    prisma.hotel.findMany({
      where: { id: { in: allHotelIds } },
      select: { id: true, name: true },
    }),
    prisma.activity.findMany({
      where: { id: { in: allActIds } },
      select: { id: true, name: true },
    }),
  ]);
  const hMap = new Map(hotels.map((h) => [h.id, h.name]));
  const actMap = new Map(activities.map((act) => [act.id, act.name]));

  // Pair days by dayNumber.
  const maxDay = Math.max(
    ...a.days.map((d) => d.dayNumber),
    ...b.days.map((d) => d.dayNumber),
    0,
  );
  const pairs: { left: typeof a.days[number] | null; right: typeof a.days[number] | null }[] = [];
  for (let i = 1; i <= maxDay; i++) {
    pairs.push({
      left: a.days.find((d) => d.dayNumber === i) ?? null,
      right: b.days.find((d) => d.dayNumber === i) ?? null,
    });
  }

  const priceDelta = b.totalPrice - a.totalPrice;

  return (
    <div>
      <PageHeader
        eyebrow="Itinerary"
        title="Version Comparison"
        subtitle={`${b.lead.contactName} — comparing v${a.version} → v${b.version}`}
        action={
          <Link
            href={`/itineraries/${id}`}
            className="rounded-lg border border-line bg-surface px-4 py-2 text-sm font-medium text-foreground hover:bg-zinc-50"
          >
            Back to v{b.version}
          </Link>
        }
      />

      <Card className="mb-6">
        <div className="grid grid-cols-3 gap-4 text-sm">
          <Summary version={a.version} price={a.totalPrice} status={a.status} />
          <div className="flex items-center justify-center">
            <span
              className={`rounded-full px-3 py-1 text-xs font-semibold ${
                priceDelta === 0
                  ? "bg-zinc-100 text-zinc-500"
                  : priceDelta < 0
                    ? "bg-green-100 text-green-700"
                    : "bg-red-100 text-red-700"
              }`}
            >
              {priceDelta === 0
                ? "No price change"
                : priceDelta < 0
                  ? `▼ ${inr(-priceDelta)} cheaper`
                  : `▲ +${inr(priceDelta)}`}
            </span>
          </div>
          <Summary version={b.version} price={b.totalPrice} status={b.status} />
        </div>
      </Card>

      <div className="space-y-4">
        {pairs.map(({ left, right }, i) => (
          <div key={i} className="grid grid-cols-2 gap-4">
            <DayCard
              day={left}
              hMap={hMap}
              actMap={actMap}
              compareWith={right}
              side="left"
            />
            <DayCard
              day={right}
              hMap={hMap}
              actMap={actMap}
              compareWith={left}
              side="right"
            />
          </div>
        ))}
      </div>
    </div>
  );
}

function Summary({
  version,
  price,
  status,
}: {
  version: number;
  price: number;
  status: string;
}) {
  return (
    <div className="rounded-lg border border-line bg-background/40 p-3 text-center">
      <div className="text-xs uppercase tracking-wider text-muted">
        Version {version}
      </div>
      <div className="mt-1 font-display text-xl font-semibold text-foreground">
        {inr(price)}
      </div>
      <div className="mt-1">
        <Badge color={status === "approved" ? "green" : "gray"}>{status}</Badge>
      </div>
    </div>
  );
}

type DayRow = {
  id: string;
  dayNumber: number;
  destinationId: string | null;
  hotelId: string | null;
  items: string | null;
  notes: string | null;
} | null;

function DayCard({
  day,
  hMap,
  actMap,
  compareWith,
  side,
}: {
  day: DayRow;
  hMap: Map<string, string>;
  actMap: Map<string, string>;
  compareWith: DayRow;
  side: "left" | "right";
}) {
  if (!day) {
    return (
      <div className="rounded-2xl border border-dashed border-line bg-background/40 p-5 text-center text-sm text-muted">
        No day here
      </div>
    );
  }
  const items = parseItems(day.items);
  const otherItems = parseItems(compareWith?.items ?? null);

  const hotelChanged = (day.hotelId ?? null) !== (compareWith?.hotelId ?? null);
  const otherActs = new Set(otherItems.activityIds ?? []);
  const myActs = items.activityIds ?? [];
  const added = side === "right" ? myActs.filter((x) => !otherActs.has(x)) : [];
  const removed = side === "left" ? myActs.filter((x) => !otherActs.has(x)) : [];
  const slotChanged = (k: keyof DayItems) =>
    (items[k] ?? "") !== (otherItems[k] ?? "");

  return (
    <div className="rounded-2xl border border-line bg-surface p-5">
      <div className="mb-1 text-xs font-semibold uppercase tracking-wider text-muted">
        Day {day.dayNumber}
        {items.destinationName ? ` · ${items.destinationName}` : ""}
      </div>
      <div className="mb-3 text-sm">
        <span className={hotelChanged ? "text-brand" : "text-foreground"}>
          {day.hotelId ? hMap.get(day.hotelId) ?? "—" : "No hotel"}
        </span>
        {hotelChanged && (
          <Badge color={side === "left" ? "red" : "green"}>
            {side === "left" ? "was" : "now"}
          </Badge>
        )}
      </div>
      <ul className="space-y-1 text-xs">
        {(items.activityIds ?? []).map((aid) => {
          const isAdded = added.includes(aid);
          return (
            <li
              key={aid}
              className={
                isAdded
                  ? "rounded bg-green-50 px-2 py-0.5 text-green-700"
                  : "text-foreground"
              }
            >
              · {actMap.get(aid) ?? aid}
              {isAdded && (
                <span className="ml-1 text-[10px] uppercase">added</span>
              )}
            </li>
          );
        })}
        {side === "left" &&
          removed.length === 0 &&
          (items.activityIds ?? []).length === 0 && (
            <li className="text-muted">No activities</li>
          )}
        {side === "left" &&
          removed.map((aid) => (
            <li
              key={aid}
              className="rounded bg-red-50 px-2 py-0.5 text-red-700 line-through"
            >
              · {actMap.get(aid) ?? aid}
            </li>
          ))}
      </ul>
      <div className="mt-3 space-y-1 text-xs">
        {(["morning", "afternoon", "evening"] as const).map((slot) => (
          <div
            key={slot}
            className={
              slotChanged(slot)
                ? "rounded bg-amber-50 px-2 py-1 text-amber-800"
                : ""
            }
          >
            <span className="font-medium capitalize text-muted">{slot}: </span>
            <span>{items[slot] || "—"}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
