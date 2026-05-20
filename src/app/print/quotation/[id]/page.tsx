import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { getSetting, SETTING_KEYS } from "@/lib/settings";
import { inr } from "@/lib/pricing";
import { PrintButton } from "@/components/print-button";

type LineItem = { category: string; detail: string; amount: number };

export default async function QuotationPrint({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  await requireUser();

  const q = await prisma.quotation.findUnique({
    where: { id },
    include: { lead: true },
  });
  if (!q) notFound();

  const gstin = await getSetting(SETTING_KEYS.companyGstin);
  let lineItems: LineItem[] = [];
  try {
    lineItems = q.lineItems ? JSON.parse(q.lineItems) : [];
  } catch {}

  return (
    <div className="mx-auto max-w-3xl bg-white p-10 text-zinc-800">
      <div className="mb-6 flex items-start justify-between border-b-4 border-[#c8102e] pb-4">
        <div>
          <div className="text-3xl font-bold text-[#c8102e]">
            Red Letter Holidays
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
          <div className="text-xs uppercase text-zinc-400">Quotation</div>
          <div className="text-xl font-semibold">{q.number}</div>
          <div className="text-sm text-zinc-500">
            Valid until{" "}
            {q.validityDate
              ? new Date(q.validityDate).toLocaleDateString("en-IN")
              : "—"}
          </div>
        </div>
        <div className="text-right text-sm">
          <div className="font-medium">{q.lead.contactName}</div>
          <div className="text-zinc-500">{q.lead.email ?? ""}</div>
          <div className="text-zinc-500">{q.lead.phone ?? ""}</div>
        </div>
      </div>

      <table className="w-full text-sm">
        <thead>
          <tr className="border-b-2 border-zinc-300 text-left">
            <th className="py-2">Category</th>
            <th className="py-2">Detail</th>
            <th className="py-2 text-right">Amount</th>
          </tr>
        </thead>
        <tbody>
          {lineItems.map((li, i) => (
            <tr key={i} className="border-b border-zinc-100">
              <td className="py-2">{li.category}</td>
              <td className="py-2 text-zinc-500">{li.detail}</td>
              <td className="py-2 text-right">{inr(li.amount)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="mt-4 ml-auto w-64 space-y-1 text-sm">
        <Row label="Subtotal" value={inr(q.subtotal)} />
        {q.discount > 0 && (
          <Row label="Discount" value={`- ${inr(q.discount)}`} />
        )}
        <Row label="GST" value={inr(q.tax)} />
        <div className="flex justify-between border-t-2 border-zinc-300 pt-2 text-base font-bold text-[#c8102e]">
          <span>Grand Total</span>
          <span>{inr(q.total)}</span>
        </div>
      </div>

      <div className="mt-10 text-xs text-zinc-400">
        Payment schedule: 25% advance on confirmation, 50% 30 days before
        travel, balance before departure. Prices subject to availability and
        currency fluctuation. © Red Letter Holidays Pvt. Ltd.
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
