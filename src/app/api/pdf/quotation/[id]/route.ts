import { NextResponse } from "next/server";
import { renderToBuffer } from "@react-pdf/renderer";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/session";
import { money } from "@/lib/currency";
import { QuotationPdf, type QuotationPdfLine } from "@/lib/pdf-docs";

export const runtime = "nodejs";

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const user = await getSessionUser();
  if (!user) return new NextResponse("Unauthorized", { status: 401 });
  const { id } = await ctx.params;

  const q = await prisma.quotation.findUnique({
    where: { id },
    include: { lead: true },
  });
  if (!q) return new NextResponse("Not found", { status: 404 });

  let lines: { category: string; detail: string; amount: number }[] = [];
  try {
    lines = q.lineItems ? JSON.parse(q.lineItems) : [];
  } catch {}
  const lineItems: QuotationPdfLine[] = lines.map((li) => ({
    category: li.category,
    detail: li.detail,
    amount: money(li.amount, q.currency, q.fxRate),
  }));

  const buf = await renderToBuffer(
    QuotationPdf({
      number: q.number,
      client: q.lead.contactName,
      contactEmail: q.lead.email ?? "",
      contactPhone: q.lead.phone ?? "",
      validity: q.validityDate
        ? new Date(q.validityDate).toLocaleDateString("en-IN")
        : "—",
      lineItems,
      subtotalText: money(q.subtotal, q.currency, q.fxRate),
      discountText:
        q.discount > 0 ? money(q.discount, q.currency, q.fxRate) : null,
      taxText: money(q.tax, q.currency, q.fxRate),
      grandTotalText: money(q.total, q.currency, q.fxRate),
      currency: q.currency,
    }),
  );

  return new NextResponse(new Uint8Array(buf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${q.number.replace(/\//g, "-")}.pdf"`,
    },
  });
}
