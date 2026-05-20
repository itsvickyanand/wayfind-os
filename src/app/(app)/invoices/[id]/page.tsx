import { notFound } from "next/navigation";
import Link from "next/link";
import { Receipt, CalendarClock } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requirePermission, can } from "@/lib/session";
import { inr } from "@/lib/pricing";
import { money } from "@/lib/currency";
import { SAC_CODE } from "@/lib/finance";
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
import { Meter } from "@/components/charts";
import { SubmitButton } from "@/components/submit-button";
import {
  recordPayment,
  voidInvoice,
  createCreditNote,
} from "../actions";

const statusColor = (s: string): "green" | "amber" | "red" | "gray" =>
  s === "paid"
    ? "green"
    : s === "partial"
      ? "amber"
      : s === "void"
        ? "red"
        : "gray";

export default async function InvoiceDetail({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  await requirePermission("invoice.create");

  const inv = await prisma.invoice.findUnique({
    where: { id },
    include: {
      payments: { orderBy: { date: "desc" } },
      quotation: { include: { lead: true } },
    },
  });
  if (!inv) notFound();

  const canPay = await can("invoice.mark_paid");
  const canVoid = await can("invoice.void");

  let bd: {
    mode?: string;
    cgst?: number;
    sgst?: number;
    igst?: number;
    rate?: number;
    taxableValue?: number;
    kind?: string;
    against?: string;
  } = {};
  try {
    bd = inv.taxBreakdown ? JSON.parse(inv.taxBreakdown) : {};
  } catch {}

  const paid = inv.payments.reduce((s, p) => s + p.amount, 0);
  const outstanding = Math.max(0, inv.amount - paid);

  const schedule = [
    { label: "Booking advance (25%)", amount: inv.amount * 0.25 },
    { label: "Before travel (50%)", amount: inv.amount * 0.5 },
    { label: "Before departure (25%)", amount: inv.amount * 0.25 },
  ];

  const kindLabel =
    bd.kind === "proforma"
      ? "Proforma Invoice"
      : bd.kind === "credit"
        ? "Credit Note"
        : "Tax Invoice";

  const coverArt = cover(
    inv.quotation.lead.destinationInterest ?? inv.number,
  );

  return (
    <div>
      <section
        className="relative mb-7 overflow-hidden rounded-2xl border border-line text-white shadow-[0_18px_46px_-22px_rgba(26,23,20,0.35)]"
        style={coverArt.style}
      >
        <div
          className="pointer-events-none absolute inset-0 opacity-30"
          style={coverArt.overlay}
        />
        <div className="relative flex flex-col gap-6 p-8 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.22em] text-white/65">
              <Receipt className="h-3.5 w-3.5" />
              {kindLabel}
              <Badge color={statusColor(inv.status)}>{inv.status}</Badge>
            </div>
            <h1 className="font-display text-4xl font-semibold leading-tight">
              {inv.number}
            </h1>
            <div className="mt-3 flex flex-wrap items-center gap-3 text-sm text-white/75">
              <span>{inv.quotation.lead.contactName}</span>
              {inv.dueDate && (
                <>
                  <span className="text-white/30">·</span>
                  <span className="inline-flex items-center gap-1">
                    <CalendarClock className="h-3.5 w-3.5" />
                    Due {new Date(inv.dueDate).toLocaleDateString("en-IN")}
                  </span>
                </>
              )}
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-3">
            <div className="rounded-xl bg-white/12 px-5 py-3 text-right ring-1 ring-inset ring-white/15">
              <div className="text-[10px] uppercase tracking-[0.18em] text-white/65">
                {outstanding > 0 ? "Outstanding" : "Amount"}
              </div>
              <div className="font-display text-3xl font-semibold">
                {money(
                  outstanding > 0 ? outstanding : inv.amount,
                  inv.currency,
                  inv.fxRate,
                )}
              </div>
              {inv.currency !== "INR" && (
                <div className="text-[10px] text-white/65">
                  {inr(outstanding > 0 ? outstanding : inv.amount)} · FX{" "}
                  {inv.fxRate}
                </div>
              )}
            </div>
            <a
              href={`/api/pdf/invoice/${inv.id}`}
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
            <div className="mb-4 flex items-center justify-between text-xs uppercase tracking-wider text-muted">
              <span className="font-medium">Tax Summary</span>
              <span>SAC {SAC_CODE}</span>
            </div>
            <div className="space-y-1.5 text-sm">
              <Row label="Taxable Value" value={inr(bd.taxableValue ?? 0)} />
              {(bd.igst ?? 0) > 0 ? (
                <Row
                  label={`IGST @ ${bd.rate ?? 0}%`}
                  value={inr(bd.igst ?? 0)}
                />
              ) : (
                <>
                  <Row
                    label={`CGST @ ${(bd.rate ?? 0) / 2}%`}
                    value={inr(bd.cgst ?? 0)}
                  />
                  <Row
                    label={`SGST @ ${(bd.rate ?? 0) / 2}%`}
                    value={inr(bd.sgst ?? 0)}
                  />
                </>
              )}
              <div className="mt-2 flex items-baseline justify-between border-t border-line pt-3">
                <span className="text-sm text-muted">Invoice Total</span>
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
                  {money(inv.amount, inv.currency, inv.fxRate)}
                </span>
              </div>
              {bd.against && (
                <div className="text-xs text-muted">
                  Credit note against {bd.against}
                </div>
              )}
            </div>
          </Card>

          <Card>
            <div className="mb-3 flex items-baseline justify-between">
              <span className="text-xs font-medium uppercase tracking-wider text-muted">
                Payments
              </span>
              <span className="text-xs text-muted">
                {inv.payments.length} recorded
              </span>
            </div>
            <Meter
              label={`${inr(paid)} collected`}
              value={paid}
              max={inv.amount || 1}
              valueText={`${inr(outstanding)} due`}
            />
            <div className="mt-5">
              {inv.payments.length === 0 ? (
                <p className="rounded-lg border border-dashed border-line bg-background/40 px-4 py-6 text-center text-sm text-muted">
                  No payments recorded yet.
                </p>
              ) : (
                <Table>
                  <thead>
                    <tr>
                      <Th>Date</Th>
                      <Th>Method</Th>
                      <Th>Reference</Th>
                      <Th>Amount</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {inv.payments.map((p) => (
                      <tr key={p.id}>
                        <Td>
                          {new Date(p.date).toLocaleDateString("en-IN")}
                        </Td>
                        <Td>
                          <span className="capitalize">{p.method}</span>
                        </Td>
                        <Td>{p.reference ?? "—"}</Td>
                        <Td>{inr(p.amount)}</Td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              )}
            </div>
          </Card>
        </div>

        <div className="space-y-4 lg:sticky lg:top-20 lg:self-start">
          {canPay && inv.status !== "void" && outstanding > 0 && (
            <Card>
              <div className="mb-3 text-xs font-medium uppercase tracking-wider text-muted">
                Record Payment
              </div>
              <form
                action={recordPayment.bind(null, inv.id)}
                className="space-y-3"
              >
                <Field label="Amount">
                  <Input
                    name="amount"
                    type="number"
                    step="0.01"
                    defaultValue={outstanding}
                  />
                </Field>
                <Field label="Method">
                  <Select name="method">
                    <option value="bank">Bank Transfer</option>
                    <option value="upi">UPI</option>
                    <option value="cheque">Cheque</option>
                    <option value="cash">Cash</option>
                  </Select>
                </Field>
                <Field label="Reference">
                  <Input name="reference" placeholder="UTR / cheque no." />
                </Field>
                <SubmitButton size="sm" pendingText="Recording…">
                  Record
                </SubmitButton>
              </form>
            </Card>
          )}

          <Card>
            <div className="mb-3 text-xs font-medium uppercase tracking-wider text-muted">
              Payment Schedule
            </div>
            <ul className="space-y-2 text-sm">
              {schedule.map((s) => (
                <li
                  key={s.label}
                  className="flex items-center justify-between rounded-lg border border-line bg-background/40 px-3 py-2"
                >
                  <span className="text-foreground">{s.label}</span>
                  <span className="font-medium text-muted">
                    {inr(s.amount)}
                  </span>
                </li>
              ))}
            </ul>
          </Card>

          <Card>
            <div className="mb-3 text-xs font-medium uppercase tracking-wider text-muted">
              Actions
            </div>
            <div className="flex flex-col gap-2">
              {canVoid && inv.status !== "void" && (
                <form action={voidInvoice.bind(null, inv.id)}>
                  <Button type="submit" size="sm" variant="danger">
                    Void invoice
                  </Button>
                </form>
              )}
              {bd.kind !== "credit" && (
                <form action={createCreditNote.bind(null, inv.id)}>
                  <Button type="submit" size="sm" variant="secondary">
                    Issue credit note
                  </Button>
                </form>
              )}
              <Link
                href={`/quotations/${inv.quotationId}`}
                className="text-sm text-brand hover:underline"
              >
                ← Source quotation
              </Link>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between">
      <span className="text-muted">{label}</span>
      <span className="text-foreground">{value}</span>
    </div>
  );
}
