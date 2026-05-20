import { NextResponse } from "next/server";
import { renderToBuffer } from "@react-pdf/renderer";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/session";
import { getSetting, SETTING_KEYS } from "@/lib/settings";
import { money } from "@/lib/currency";
import { InvoicePdf } from "@/lib/pdf-docs";

export const runtime = "nodejs";

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const user = await getSessionUser();
  if (!user) return new NextResponse("Unauthorized", { status: 401 });
  const { id } = await ctx.params;

  const inv = await prisma.invoice.findUnique({
    where: { id },
    include: {
      payments: true,
      quotation: { include: { lead: true } },
    },
  });
  if (!inv) return new NextResponse("Not found", { status: 404 });

  const gstin = await getSetting(SETTING_KEYS.companyGstin);
  let bd: {
    cgst?: number;
    sgst?: number;
    igst?: number;
    rate?: number;
    taxableValue?: number;
    kind?: "invoice" | "proforma" | "credit";
  } = {};
  try {
    bd = inv.taxBreakdown ? JSON.parse(inv.taxBreakdown) : {};
  } catch {}

  const paid = inv.payments.reduce((s, p) => s + p.amount, 0);
  const balance = Math.max(0, inv.amount - paid);
  const fmt = (n: number) => money(n, inv.currency, inv.fxRate);

  const buf = await renderToBuffer(
    InvoicePdf({
      number: inv.number,
      kind: bd.kind ?? "invoice",
      date: new Date(inv.createdAt).toLocaleDateString("en-IN"),
      client: inv.quotation.lead.contactName,
      contactEmail: inv.quotation.lead.email ?? "",
      contactPhone: inv.quotation.lead.phone ?? "",
      taxableValue: fmt(bd.taxableValue ?? 0),
      cgst: (bd.cgst ?? 0) > 0 ? fmt(bd.cgst!) : null,
      sgst: (bd.sgst ?? 0) > 0 ? fmt(bd.sgst!) : null,
      igst: (bd.igst ?? 0) > 0 ? fmt(bd.igst!) : null,
      rate: bd.rate ?? 0,
      total: fmt(inv.amount),
      paid: paid > 0 ? fmt(paid) : null,
      balance: paid > 0 ? fmt(balance) : null,
      gstin: gstin || null,
      currency: inv.currency,
    }),
  );

  return new NextResponse(new Uint8Array(buf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${inv.number.replace(/\//g, "-")}.pdf"`,
    },
  });
}
