import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requirePermission, can } from "@/lib/session";
import { inr } from "@/lib/pricing";
import { ageingBucket } from "@/lib/finance";
import {
  PageHeader,
  Table,
  Th,
  Td,
  Badge,
  Card,
  EmptyState,
} from "@/components/ui";
import {
  parseTableQuery,
  SortableTh,
  TablePager,
} from "@/components/table-controls";
import { ManualInvoiceForm } from "@/components/manual-invoice-form";
import { createManualInvoice } from "./actions";

const SORT_MAP: Record<string, string> = {
  number: "number",
  amount: "amount",
  status: "status",
  createdAt: "createdAt",
};

export default async function InvoicesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requirePermission("invoice.create");
  const canExport = await can("invoice.export");
  const sp = await searchParams;
  const query = parseTableQuery(sp, { sort: "createdAt", dir: "desc" });
  const sortField =
    query.sort && SORT_MAP[query.sort] ? SORT_MAP[query.sort] : "createdAt";
  const kindFilter = typeof sp.kind === "string" ? sp.kind : null;

  const [total, allForKpi, allForList, leads] = await Promise.all([
    prisma.invoice.count(),
    // Aggregate across all invoices for the KPI strip and ageing buckets.
    prisma.invoice.findMany({ include: { payments: true } }),
    prisma.invoice.findMany({
      include: {
        payments: true,
        quotation: { include: { lead: { select: { contactName: true } } } },
      },
      orderBy: { [sortField]: query.dir },
    }),
    prisma.lead.findMany({
      select: { id: true, contactName: true, destinationInterest: true },
      orderBy: { updatedAt: "desc" },
      take: 100,
    }),
  ]);

  function invKind(taxBreakdown: string | null): string {
    try {
      const bd = taxBreakdown ? JSON.parse(taxBreakdown) : {};
      return (bd.kind as string) ?? "invoice";
    } catch {
      return "invoice";
    }
  }
  const filtered = kindFilter
    ? allForList.filter((iv) => invKind(iv.taxBreakdown) === kindFilter)
    : allForList;
  const invoices = filtered.slice(
    (query.page - 1) * query.perPage,
    query.page * query.perPage,
  );
  const filteredTotal = filtered.length;
  const kindCounts: Record<string, number> = {};
  for (const iv of allForList) {
    const k = invKind(iv.taxBreakdown);
    kindCounts[k] = (kindCounts[k] ?? 0) + 1;
  }

  let totalBilled = 0;
  let totalOutstanding = 0;
  const ageing: Record<string, number> = {};
  for (const iv of allForKpi) {
    const paid = iv.payments.reduce((s, p) => s + p.amount, 0);
    const outstanding = Math.max(0, iv.amount - paid);
    totalBilled += iv.amount;
    totalOutstanding += outstanding;
    if (outstanding > 0 && iv.status !== "void") {
      const b = ageingBucket(iv.dueDate);
      ageing[b] = (ageing[b] ?? 0) + outstanding;
    }
  }

  const rows = invoices.map((iv) => {
    const paid = iv.payments.reduce((s, p) => s + p.amount, 0);
    const outstanding = Math.max(0, iv.amount - paid);
    return { iv, paid, outstanding };
  });

  return (
    <div>
      <PageHeader
        title="Invoices"
        subtitle="Tax invoices, proforma, credit notes — and receivables"
        action={
          <div className="flex flex-wrap items-center gap-2">
            <ManualInvoiceForm
              leads={leads.map((l) => ({
                id: l.id,
                label: `${l.contactName}${
                  l.destinationInterest ? ` — ${l.destinationInterest}` : ""
                }`,
              }))}
              action={createManualInvoice}
            />
            {canExport && (
              <>
                <a
                  href="/api/export/accounting?format=csv"
                  className="inline-flex items-center rounded-md border border-line bg-surface px-3 py-2 text-xs font-medium text-foreground hover:bg-zinc-50"
                >
                  Export CSV
                </a>
                <a
                  href="/api/export/accounting?format=tally"
                  className="inline-flex items-center rounded-md border border-line bg-surface px-3 py-2 text-xs font-medium text-foreground hover:bg-zinc-50"
                >
                  Export Tally
                </a>
              </>
            )}
          </div>
        }
      />

      {/* Kind filter chips */}
      <div className="mb-4 flex flex-wrap gap-2">
        <Link
          href="/invoices"
          className={`rounded-full px-3 py-1 text-xs ${
            !kindFilter
              ? "bg-brand text-white"
              : "border border-line bg-surface text-muted"
          }`}
        >
          All ({allForList.length})
        </Link>
        {(["invoice", "proforma", "credit"] as const).map((k) => (
          <Link
            key={k}
            href={`/invoices?kind=${k}`}
            className={`rounded-full px-3 py-1 text-xs ${
              kindFilter === k
                ? "bg-brand text-white"
                : "border border-line bg-surface text-muted"
            }`}
          >
            {k === "invoice"
              ? "Tax Invoice"
              : k === "proforma"
                ? "Proforma"
                : "Credit Note"}{" "}
            ({kindCounts[k] ?? 0})
          </Link>
        ))}
      </div>

      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Card>
          <div className="text-sm text-zinc-500">Total Billed</div>
          <div className="mt-1 text-2xl font-semibold">
            {inr(totalBilled)}
          </div>
        </Card>
        <Card>
          <div className="text-sm text-zinc-500">Outstanding</div>
          <div className="mt-1 text-2xl font-semibold text-brand">
            {inr(totalOutstanding)}
          </div>
        </Card>
        <Card>
          <div className="text-sm text-zinc-500">Collected</div>
          <div className="mt-1 text-2xl font-semibold text-green-600">
            {inr(totalBilled - totalOutstanding)}
          </div>
        </Card>
        <Card>
          <div className="text-sm text-zinc-500">Ageing (overdue)</div>
          <div className="mt-1 text-xs text-zinc-600">
            {["0-30", "31-60", "61-90", "90+"].map((b) => (
              <div key={b} className="flex justify-between">
                <span>{b}</span>
                <span>{inr(ageing[b] ?? 0)}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {rows.length === 0 ? (
        <EmptyState>No invoices yet. Generate one from a quotation.</EmptyState>
      ) : (
        <>
          <Table>
            <thead>
              <tr>
                <SortableTh
                  field="number"
                  label="Number"
                  basePath="/invoices"
                  query={query}
                  searchParams={sp}
                />
                <Th>Kind</Th>
                <Th>Client</Th>
                <SortableTh
                  field="amount"
                  label="Amount"
                  basePath="/invoices"
                  query={query}
                  searchParams={sp}
                />
                <Th>Outstanding</Th>
                <SortableTh
                  field="status"
                  label="Status"
                  basePath="/invoices"
                  query={query}
                  searchParams={sp}
                />
              </tr>
            </thead>
            <tbody>
              {rows.map(({ iv, outstanding }) => {
                const kind = invKind(iv.taxBreakdown);
                return (
                <tr key={iv.id} className="hover:bg-zinc-50">
                  <Td>
                    <Link
                      href={`/invoices/${iv.id}`}
                      className="font-medium text-brand hover:underline"
                    >
                      {iv.number}
                    </Link>
                  </Td>
                  <Td>
                    <Badge
                      color={
                        kind === "credit"
                          ? "red"
                          : kind === "proforma"
                            ? "amber"
                            : "blue"
                      }
                    >
                      {kind === "invoice"
                        ? "Tax"
                        : kind === "proforma"
                          ? "Proforma"
                          : "Credit"}
                    </Badge>
                  </Td>
                  <Td>{iv.quotation.lead.contactName}</Td>
                  <Td>{inr(iv.amount)}</Td>
                  <Td>{inr(outstanding)}</Td>
                  <Td>
                    <Badge
                      color={
                        iv.status === "paid"
                          ? "green"
                          : iv.status === "void"
                            ? "red"
                            : iv.status === "partial"
                              ? "amber"
                              : "gray"
                      }
                    >
                      {iv.status}
                    </Badge>
                  </Td>
                </tr>
                );
              })}
            </tbody>
          </Table>
          <TablePager
            basePath="/invoices"
            query={query}
            total={filteredTotal}
            searchParams={sp}
          />
        </>
      )}
    </div>
  );
}
