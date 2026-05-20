import { notFound } from "next/navigation";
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
  StatCard,
} from "@/components/ui";

function normalise(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

export default async function VendorDetailPage({
  params,
}: {
  params: Promise<{ name: string }>;
}) {
  const { name } = await params;
  await requirePermission("invoice.create");
  const decoded = decodeURIComponent(name);

  const all = await prisma.supplierBooking.findMany({
    include: {
      booking: {
        include: {
          lead: {
            select: { id: true, contactName: true, destinationInterest: true },
          },
        },
      },
    },
    orderBy: { fromDate: "desc" },
  });
  const rows = all.filter((r) => normalise(r.supplierName) === decoded);
  if (rows.length === 0) notFound();

  const displayName = rows[0].supplierName;
  const committed = rows.reduce((s, r) => s + r.costPrice, 0);
  const paid = rows.reduce((s, r) => s + (r.paidToVendor ?? 0), 0);
  const outstanding = Math.max(0, committed - paid);
  const sell = rows.reduce((s, r) => s + r.sellPrice, 0);
  const margin = sell - committed;

  return (
    <div>
      <PageHeader
        eyebrow="Vendor ledger"
        title={displayName}
        subtitle={`${rows.length} supplier booking${rows.length === 1 ? "" : "s"} across the company`}
        action={
          <Link
            href="/vendors/payouts"
            className="rounded-lg border border-line bg-surface px-3 py-2 text-xs font-medium text-foreground hover:bg-zinc-50"
          >
            ← All vendors
          </Link>
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-5">
        <StatCard
          label="Committed (cost)"
          value={inr(committed)}
          accent="gold"
        />
        <StatCard label="Paid" value={inr(paid)} accent="green" />
        <StatCard
          label="Outstanding"
          value={inr(outstanding)}
          accent={outstanding > 0 ? "brand" : "default"}
        />
        <StatCard
          label="We charged client"
          value={inr(sell)}
          accent="default"
        />
        <StatCard
          label="Margin"
          value={inr(margin)}
          hint={
            sell > 0 ? `${Math.round((margin / sell) * 100)}% of sell` : ""
          }
          accent={margin >= 0 ? "green" : "brand"}
        />
      </div>

      <Table>
          <thead>
            <tr>
              <Th>Booking</Th>
              <Th>Service</Th>
              <Th>Dates</Th>
              <Th>Status</Th>
              <Th>Cost</Th>
              <Th>Paid</Th>
              <Th>PO</Th>
              <Th>Notes</Th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const due = Math.max(0, r.costPrice - (r.paidToVendor ?? 0));
              return (
                <tr key={r.id} className="hover:bg-zinc-50">
                  <Td>
                    <Link
                      href={`/bookings/${r.bookingId}`}
                      className="font-medium text-brand hover:underline"
                    >
                      {r.booking?.lead?.contactName ?? "—"}
                    </Link>
                    {r.booking?.lead?.destinationInterest && (
                      <div className="text-xs text-muted">
                        {r.booking.lead.destinationInterest}
                      </div>
                    )}
                  </Td>
                  <Td>
                    <span className="capitalize">{r.service}</span>
                  </Td>
                  <Td>
                    {r.fromDate ? (
                      <span className="text-xs">
                        {new Date(r.fromDate).toLocaleDateString("en-IN")}
                        {r.toDate &&
                          ` → ${new Date(r.toDate).toLocaleDateString("en-IN")}`}
                      </span>
                    ) : (
                      "—"
                    )}
                  </Td>
                  <Td>
                    <Badge
                      color={
                        r.status === "confirmed"
                          ? "green"
                          : r.status === "cancelled"
                            ? "red"
                            : "amber"
                      }
                    >
                      {r.status}
                    </Badge>
                  </Td>
                  <Td>{inr(r.costPrice)}</Td>
                  <Td>
                    <div>
                      <div
                        className={
                          (r.paidToVendor ?? 0) >= r.costPrice &&
                          r.costPrice > 0
                            ? "text-green-700"
                            : "text-foreground"
                        }
                      >
                        {inr(r.paidToVendor ?? 0)}
                      </div>
                      {due > 0 && (
                        <div className="text-[11px] text-amber-700">
                          {inr(due)} due
                        </div>
                      )}
                    </div>
                  </Td>
                  <Td>
                    {r.poNumber ? (
                      <a
                        href={`/api/pdf/po/${r.id}`}
                        target="_blank"
                        rel="noreferrer"
                        className="font-mono text-xs text-brand hover:underline"
                      >
                        {r.poNumber}
                      </a>
                    ) : (
                      <span className="text-xs text-muted">—</span>
                    )}
                  </Td>
                  <Td>
                    <span className="text-xs text-muted">
                      {r.notes ?? ""}
                    </span>
                  </Td>
                </tr>
              );
            })}
          </tbody>
        </Table>
    </div>
  );
}
