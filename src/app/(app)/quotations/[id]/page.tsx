import { notFound } from "next/navigation";
import Link from "next/link";
import { CalendarClock, FileText, Receipt } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requirePermission, can } from "@/lib/session";
import { inr } from "@/lib/pricing";
import { money, CURRENCIES } from "@/lib/currency";
import { cover } from "@/lib/cover";
import {
  Card,
  Input,
  Select,
  Field,
  Button,
  Badge,
  Table,
  Th,
  Td,
} from "@/components/ui";
import {
  applyDiscount,
  setQuotationStatus,
  approveDiscount,
  setQuotationCurrency,
} from "../actions";
import { SubmitButton } from "@/components/submit-button";
import { createInvoiceFromQuotation } from "@/app/(app)/invoices/actions";

type LineItem = { category: string; detail: string; amount: number };

const statusColor = (s: string): "green" | "amber" | "red" | "gray" =>
  s === "accepted" || s === "approved"
    ? "green"
    : s.includes("pending")
      ? "amber"
      : s === "declined"
        ? "red"
        : "gray";

export default async function QuotationDetail({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  await requirePermission("quotation.create");

  const q = await prisma.quotation.findUnique({
    where: { id },
    include: { lead: true, itinerary: true, invoices: true },
  });
  if (!q) notFound();

  const canApprove = await can("quotation.approve");
  const canInvoice = await can("invoice.create");
  const otherQuotes = await prisma.quotation.findMany({
    where: {
      leadId: q.leadId,
      NOT: { id },
      status: { not: "internal_manual" },
    },
    orderBy: { createdAt: "desc" },
    select: { id: true, number: true, total: true, status: true, currency: true, fxRate: true },
  });
  let lineItems: LineItem[] = [];
  try {
    lineItems = q.lineItems ? JSON.parse(q.lineItems) : [];
  } catch {}

  const discountAction = applyDiscount.bind(null, id);
  const coverArt = cover(q.lead.destinationInterest ?? q.number);
  const discountPct =
    q.subtotal > 0 ? Math.round((q.discount / q.subtotal) * 100) : 0;

  return (
    <div>
      {/* Editorial hero */}
      <section
        className="relative mb-7 overflow-hidden rounded-2xl border border-line text-white shadow-[0_18px_46px_-22px_rgba(26,23,20,0.35)]"
        style={coverArt.style}
      >
        <div
          className="pointer-events-none absolute inset-0 opacity-30"
          style={coverArt.overlay}
        />
        <div className="relative flex flex-col gap-6 p-8 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0">
            <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.22em] text-white/65">
              <FileText className="h-3.5 w-3.5" />
              Quotation · v{q.version}
              <Badge color={statusColor(q.status)}>
                {q.status.replace(/_/g, " ")}
              </Badge>
            </div>
            <h1 className="font-display text-4xl font-semibold leading-tight">
              {q.number}
            </h1>
            <div className="mt-3 flex flex-wrap items-center gap-3 text-sm text-white/75">
              <span>{q.lead.contactName}</span>
              {q.lead.destinationInterest && (
                <>
                  <span className="text-white/30">·</span>
                  <span>{q.lead.destinationInterest}</span>
                </>
              )}
              {q.validityDate && (
                <>
                  <span className="text-white/30">·</span>
                  <span className="inline-flex items-center gap-1">
                    <CalendarClock className="h-3.5 w-3.5" />
                    Valid until{" "}
                    {new Date(q.validityDate).toLocaleDateString("en-IN")}
                  </span>
                </>
              )}
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-3">
            <div className="rounded-xl bg-white/12 px-5 py-3 text-right ring-1 ring-inset ring-white/15">
              <div className="text-[10px] uppercase tracking-[0.18em] text-white/65">
                Grand Total
              </div>
              <div className="font-display text-3xl font-semibold">
                {money(q.total, q.currency, q.fxRate)}
              </div>
              {q.currency !== "INR" && (
                <div className="text-[10px] text-white/65">
                  {inr(q.total)} @ {q.fxRate} {q.currency}/INR
                </div>
              )}
            </div>
            <a
              href={`/api/pdf/quotation/${id}`}
              target="_blank"
              className="rounded-lg border border-white/25 bg-white/5 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-white/15"
            >
              Print / PDF
            </a>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Card>
            <div className="mb-4 text-xs font-medium uppercase tracking-wider text-muted">
              Line Items
            </div>
            <Table>
              <thead>
                <tr>
                  <Th>Category</Th>
                  <Th>Detail</Th>
                  <Th>Amount</Th>
                </tr>
              </thead>
              <tbody>
                {lineItems.map((li, i) => (
                  <tr key={i}>
                    <Td>{li.category}</Td>
                    <Td>{li.detail}</Td>
                    <Td>{inr(li.amount)}</Td>
                  </tr>
                ))}
                {lineItems.length === 0 && (
                  <tr>
                    <Td>No itemised lines.</Td>
                    <Td>—</Td>
                    <Td>—</Td>
                  </tr>
                )}
              </tbody>
            </Table>

            <div className="mt-5 space-y-1.5 text-sm">
              <Row label="Subtotal (incl. markup)" value={inr(q.subtotal)} />
              {q.discount > 0 && (
                <Row
                  label={`Discount (${discountPct}%)`}
                  value={`− ${inr(q.discount)}`}
                  tone="muted"
                />
              )}
              <Row label="GST" value={inr(q.tax)} />
              <div className="mt-2 flex items-baseline justify-between border-t border-line pt-3">
                <span className="text-sm text-muted">Grand Total</span>
                <span
                  className="font-display text-3xl font-semibold"
                  style={{
                    background:
                      "linear-gradient(90deg, var(--brand) 0%, var(--gold) 100%)",
                    WebkitBackgroundClip: "text",
                    WebkitTextFillColor: "transparent",
                    backgroundClip: "text",
                  }}
                >
                  {money(q.total, q.currency, q.fxRate)}
                </span>
              </div>
            </div>
          </Card>

          {q.itinerary && (
            <Link
              href={`/itineraries/${q.itinerary.id}`}
              className="inline-flex items-center gap-2 rounded-lg border border-line bg-surface px-4 py-2.5 text-sm font-medium text-foreground transition-colors hover:border-brand/40 hover:bg-brand-tint/30"
            >
              ← Source itinerary · v{q.itinerary.version}
            </Link>
          )}
        </div>

        <div className="space-y-4 lg:sticky lg:top-20 lg:self-start">
          <Card>
            <div className="mb-2 text-xs font-medium uppercase tracking-wider text-muted">
              Apply Discount
            </div>
            <form action={discountAction} className="flex gap-2">
              <Input
                name="discount"
                type="number"
                min={0}
                defaultValue={q.discount}
              />
              <SubmitButton size="sm" pendingText="…">
                Apply
              </SubmitButton>
            </form>
            <p className="mt-2 text-xs text-muted">
              Discounts above 10% of subtotal route to a Sales Manager.
            </p>
          </Card>

          {q.status === "pending_discount_approval" && canApprove && (
            <Card className="border-amber-200 bg-amber-50/60">
              <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-amber-700">
                Discount approval required
              </div>
              <form action={approveDiscount.bind(null, id)}>
                <Button type="submit" size="sm">
                  Approve discount
                </Button>
              </form>
            </Card>
          )}

          <Card>
            <div className="mb-3 text-xs font-medium uppercase tracking-wider text-muted">
              Workflow
            </div>
            <div className="flex flex-col gap-1.5">
              {[
                "draft",
                "sent",
                "accepted",
                "revision_requested",
                "declined",
              ].map((st) => {
                const active = q.status === st;
                return (
                  <form key={st} action={setQuotationStatus.bind(null, id, st)}>
                    <button
                      disabled={active}
                      className={`flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left text-sm transition-colors ${
                        active
                          ? "border-brand/40 bg-brand-tint/40 font-medium text-brand"
                          : "border-line text-foreground hover:bg-background/60"
                      }`}
                    >
                      <span className="capitalize">
                        {st.replace(/_/g, " ")}
                      </span>
                      {active && <span className="text-brand">✓</span>}
                    </button>
                  </form>
                );
              })}
            </div>
          </Card>

          {otherQuotes.length > 0 && (
            <Card>
              <div className="mb-3 text-xs font-medium uppercase tracking-wider text-muted">
                Compare with
              </div>
              <ul className="space-y-1.5 text-sm">
                {otherQuotes.map((o) => (
                  <li key={o.id}>
                    <Link
                      href={`/quotations/${id}/diff/${o.id}`}
                      className="flex items-center justify-between rounded-lg border border-line bg-background/40 px-3 py-2 hover:border-brand/30"
                    >
                      <span className="text-foreground">{o.number}</span>
                      <span className="text-xs text-muted">
                        {money(o.total, o.currency, o.fxRate)} · {o.status}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          <Card>
            <div className="mb-3 text-xs font-medium uppercase tracking-wider text-muted">
              Currency
            </div>
            <form
              action={setQuotationCurrency.bind(null, id)}
              className="grid grid-cols-2 gap-2"
            >
              <Field label="Code">
                <Select name="currency" defaultValue={q.currency}>
                  {CURRENCIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="FX from INR">
                <Input
                  name="fxRate"
                  type="number"
                  step="0.0001"
                  defaultValue={q.fxRate}
                />
              </Field>
              <div className="col-span-2">
                <Button type="submit" size="sm">
                  Update
                </Button>
              </div>
            </form>
            <p className="mt-2 text-[11px] text-muted">
              Stored amounts stay in INR; FX controls the displayed currency.
            </p>
          </Card>

          {canInvoice && (
            <Card>
              <div className="mb-3 flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-muted">
                <Receipt className="h-3.5 w-3.5" />
                Invoicing
              </div>
              {q.invoices.length > 0 ? (
                <ul className="mb-3 space-y-1.5 text-sm">
                  {q.invoices.map((iv) => (
                    <li key={iv.id}>
                      <Link
                        href={`/invoices/${iv.id}`}
                        className="flex items-center justify-between rounded-lg border border-line bg-background/40 px-3 py-2 transition-colors hover:border-brand/30"
                      >
                        <span className="text-foreground">{iv.number}</span>
                        <span className="text-xs text-muted">
                          {inr(iv.amount)} · {iv.status}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mb-3 text-sm text-muted">No invoice yet.</p>
              )}
              <div className="flex flex-col gap-2">
                <form
                  action={createInvoiceFromQuotation.bind(
                    null,
                    id,
                    "invoice",
                  )}
                >
                  <Button type="submit" size="sm">
                    Generate Tax Invoice
                  </Button>
                </form>
                <form
                  action={createInvoiceFromQuotation.bind(
                    null,
                    id,
                    "proforma",
                  )}
                >
                  <Button type="submit" size="sm" variant="secondary">
                    Generate Proforma
                  </Button>
                </form>
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

function Row({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: "muted";
}) {
  return (
    <div className="flex justify-between">
      <span className="text-muted">{label}</span>
      <span className={tone === "muted" ? "text-muted" : "text-foreground"}>
        {value}
      </span>
    </div>
  );
}
