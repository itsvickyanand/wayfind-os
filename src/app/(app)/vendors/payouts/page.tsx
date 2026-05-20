import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/session";
import { inr } from "@/lib/pricing";
import {
  PageHeader,
  Table,
  Th,
  Td,
  Badge,
  EmptyState,
  StatCard,
} from "@/components/ui";

type Row = {
  key: string;
  name: string;
  bookings: number;
  committed: number;
  paid: number;
  outstanding: number;
  services: Record<string, number>;
  latest: Date;
  poCount: number;
};

function normalise(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

export default async function VendorPayoutsPage() {
  await requirePermission("invoice.create");

  const rows = await prisma.supplierBooking.findMany({
    include: {
      booking: { include: { lead: { select: { contactName: true } } } },
    },
    orderBy: { createdAt: "desc" },
  });

  // Aggregate by normalised supplier name.
  const byVendor = new Map<string, Row>();
  for (const r of rows) {
    const key = normalise(r.supplierName);
    const entry =
      byVendor.get(key) ??
      {
        key,
        name: r.supplierName,
        bookings: 0,
        committed: 0,
        paid: 0,
        outstanding: 0,
        services: {},
        latest: r.createdAt,
        poCount: 0,
      };
    entry.bookings += 1;
    entry.committed += r.costPrice;
    entry.paid += r.paidToVendor ?? 0;
    entry.outstanding = Math.max(0, entry.committed - entry.paid);
    entry.services[r.service] = (entry.services[r.service] ?? 0) + 1;
    if (r.createdAt > entry.latest) entry.latest = r.createdAt;
    if (r.poNumber) entry.poCount += 1;
    byVendor.set(key, entry);
  }

  const list = [...byVendor.values()].sort((a, b) => b.committed - a.committed);
  const grandCommitted = list.reduce((s, x) => s + x.committed, 0);
  const grandPaid = list.reduce((s, x) => s + x.paid, 0);
  const grandOutstanding = Math.max(0, grandCommitted - grandPaid);
  const vendorsWithOutstanding = list.filter((x) => x.outstanding > 0).length;

  return (
    <div>
      <PageHeader
        eyebrow="Finance"
        title="Vendor payouts"
        subtitle="How much you owe and have paid each supplier across every booking"
      />

      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Vendors" value={list.length} accent="default" />
        <StatCard
          label="Committed (cost)"
          value={inr(grandCommitted)}
          accent="gold"
          hint="across all supplier bookings"
        />
        <StatCard
          label="Paid to vendors"
          value={inr(grandPaid)}
          accent="green"
        />
        <StatCard
          label="Outstanding"
          value={inr(grandOutstanding)}
          hint={`${vendorsWithOutstanding} vendor${vendorsWithOutstanding === 1 ? "" : "s"} owed`}
          accent="brand"
        />
      </div>

      {list.length === 0 ? (
        <EmptyState>
          No supplier bookings logged yet. Add them from each booking&apos;s
          supplier confirmations card.
        </EmptyState>
      ) : (
        <Table>
            <thead>
              <tr>
                <Th>Vendor</Th>
                <Th>Service mix</Th>
                <Th>Bookings</Th>
                <Th>Committed</Th>
                <Th>Paid</Th>
                <Th>Outstanding</Th>
                <Th>Last activity</Th>
              </tr>
            </thead>
            <tbody>
              {list.map((v) => (
                <tr key={v.key} className="hover:bg-zinc-50">
                  <Td>
                    <Link
                      href={`/vendors/${encodeURIComponent(v.key)}`}
                      className="font-medium text-brand hover:underline"
                    >
                      {v.name}
                    </Link>
                  </Td>
                  <Td>
                    <div className="flex flex-wrap gap-1">
                      {Object.entries(v.services).map(([s, n]) => (
                        <Badge
                          key={s}
                          color={
                            s === "hotel"
                              ? "blue"
                              : s === "activity"
                                ? "amber"
                                : "gray"
                          }
                        >
                          {s} · {n}
                        </Badge>
                      ))}
                    </div>
                  </Td>
                  <Td>{v.bookings}</Td>
                  <Td>{inr(v.committed)}</Td>
                  <Td>
                    <span
                      className={
                        v.paid >= v.committed && v.committed > 0
                          ? "text-green-700"
                          : v.paid > 0
                            ? "text-amber-700"
                            : "text-muted"
                      }
                    >
                      {inr(v.paid)}
                    </span>
                  </Td>
                  <Td>
                    <span
                      className={
                        v.outstanding > 0
                          ? "font-medium text-brand"
                          : "text-muted"
                      }
                    >
                      {inr(v.outstanding)}
                    </span>
                  </Td>
                  <Td>
                    <span className="text-muted">
                      {v.latest.toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "short",
                      })}
                    </span>
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
      )}
    </div>
  );
}
