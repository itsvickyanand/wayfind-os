import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { getSetting, SETTING_KEYS } from "@/lib/settings";
import { inr } from "@/lib/pricing";
import { SAC_CODE } from "@/lib/finance";
import { PrintButton } from "@/components/print-button";

export default async function InvoicePrint({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  await requireUser();

  const inv = await prisma.invoice.findUnique({
    where: { id },
    include: {
      payments: true,
      quotation: { include: { lead: true } },
    },
  });
  if (!inv) notFound();

  const gstin = await getSetting(SETTING_KEYS.companyGstin);
  let bd: {
    mode?: string;
    cgst?: number;
    sgst?: number;
    igst?: number;
    rate?: number;
    taxableValue?: number;
    kind?: string;
  } = {};
  try {
    bd = inv.taxBreakdown ? JSON.parse(inv.taxBreakdown) : {};
  } catch {}

  const paid = inv.payments.reduce((s, p) => s + p.amount, 0);
  const title =
    bd.kind === "proforma"
      ? "PROFORMA INVOICE"
      : bd.kind === "credit"
        ? "CREDIT NOTE"
        : "TAX INVOICE";

  return (
    <div className="mx-auto max-w-3xl bg-white p-10 text-zinc-800">
      <div className="mb-6 flex items-start justify-between border-b-4 border-[#c8102e] pb-4">
        <div>
          <div className="text-2xl font-bold text-[#c8102e]">
            Red Letter Holidays Pvt. Ltd.
          </div>
          <div className="text-sm text-zinc-500">
            M3M Cosmopolitan, Sector-66, Gurugram, Haryana
          </div>
          {gstin && (
            <div className="text-xs text-zinc-500">GSTIN: {gstin}</div>
          )}
        </div>
        <PrintButton />
      </div>

      <div className="mb-6 flex justify-between">
        <div>
          <div className="text-lg font-bold">{title}</div>
          <div className="text-sm">{inv.number}</div>
          <div className="text-sm text-zinc-500">
            Date: {new Date(inv.createdAt).toLocaleDateString("en-IN")}
          </div>
        </div>
        <div className="text-right text-sm">
          <div className="text-xs uppercase text-zinc-400">Bill To</div>
          <div className="font-medium">{inv.quotation.lead.contactName}</div>
          <div className="text-zinc-500">
            {inv.quotation.lead.email ?? ""}
          </div>
          <div className="text-zinc-500">
            {inv.quotation.lead.phone ?? ""}
          </div>
        </div>
      </div>

      <table className="w-full text-sm">
        <thead>
          <tr className="border-b-2 border-zinc-300 text-left">
            <th className="py-2">Description</th>
            <th className="py-2">SAC</th>
            <th className="py-2 text-right">Amount</th>
          </tr>
        </thead>
        <tbody>
          <tr className="border-b border-zinc-100">
            <td className="py-2">
              Travel package — {inv.quotation.lead.destinationInterest ?? "Tour"}
            </td>
            <td className="py-2">{SAC_CODE}</td>
            <td className="py-2 text-right">
              {inr(bd.taxableValue ?? 0)}
            </td>
          </tr>
        </tbody>
      </table>

      <div className="mt-4 ml-auto w-72 space-y-1 text-sm">
        <Row label="Taxable Value" value={inr(bd.taxableValue ?? 0)} />
        {(bd.igst ?? 0) > 0 ? (
          <Row label={`IGST @ ${bd.rate ?? 0}%`} value={inr(bd.igst ?? 0)} />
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
        <div className="flex justify-between border-t-2 border-zinc-300 pt-2 text-base font-bold text-[#c8102e]">
          <span>Total</span>
          <span>{inr(inv.amount)}</span>
        </div>
        {paid > 0 && (
          <>
            <Row label="Paid" value={inr(paid)} />
            <Row
              label="Balance Due"
              value={inr(Math.max(0, inv.amount - paid))}
            />
          </>
        )}
      </div>

      <div className="mt-10 text-xs text-zinc-400">
        This is a computer-generated document. Subject to Gurugram
        jurisdiction. © Red Letter Holidays Pvt. Ltd.
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between text-zinc-600">
      <span>{label}</span>
      <span>{value}</span>
    </div>
  );
}
