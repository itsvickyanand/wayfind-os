import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/session";
import { PageHeader, Card, Badge, EmptyState } from "@/components/ui";

export default async function CalendarPage() {
  await requirePermission("operations.view");

  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const horizon = new Date(now);
  horizon.setDate(now.getDate() + 90);

  const bookings = await prisma.booking.findMany({
    where: {
      departureDate: { gte: now, lte: horizon },
      status: { notIn: ["trip_completed"] },
    },
    orderBy: { departureDate: "asc" },
    include: {
      lead: { select: { contactName: true, destinationInterest: true } },
    },
  });

  // Group by week-of-month label.
  const groups: Record<string, typeof bookings> = {};
  for (const b of bookings) {
    if (!b.departureDate) continue;
    const key = b.departureDate.toLocaleDateString("en-IN", {
      month: "long",
      year: "numeric",
    });
    (groups[key] ??= []).push(b);
  }

  const totalPax = bookings.length;

  return (
    <div>
      <PageHeader
        eyebrow="Operations"
        title="Upcoming Departures"
        subtitle={`Next 90 days · ${totalPax} confirmed booking${
          totalPax === 1 ? "" : "s"
        }`}
      />

      {bookings.length === 0 ? (
        <EmptyState>
          No upcoming departures. Set a departure date from any booking.
        </EmptyState>
      ) : (
        <div className="space-y-6">
          {Object.entries(groups).map(([month, items]) => (
            <Card key={month}>
              <div className="mb-3 font-display text-lg font-semibold text-foreground">
                {month}
              </div>
              <ul className="space-y-2">
                {items.map((b) => {
                  const dep = b.departureDate!;
                  const ret = b.returnDate;
                  const days = ret
                    ? Math.round(
                        (ret.getTime() - dep.getTime()) /
                          (1000 * 60 * 60 * 24),
                      )
                    : null;
                  return (
                    <li
                      key={b.id}
                      className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-background/40 px-4 py-3"
                    >
                      <div className="flex h-12 w-14 shrink-0 flex-col items-center justify-center rounded-lg bg-brand-tint text-brand">
                        <span className="text-[10px] uppercase">
                          {dep.toLocaleDateString("en-IN", { month: "short" })}
                        </span>
                        <span className="font-display text-xl font-semibold">
                          {dep.getDate()}
                        </span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <Link
                          href={`/bookings/${b.id}`}
                          className="font-medium text-foreground hover:text-brand"
                        >
                          {b.lead?.contactName ?? "—"}
                        </Link>
                        <div className="text-xs text-muted">
                          {b.lead?.destinationInterest ?? "—"}
                          {days && ` · ${days} nights`}
                        </div>
                      </div>
                      <Badge color="blue">{b.status.replace(/_/g, " ")}</Badge>
                    </li>
                  );
                })}
              </ul>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
