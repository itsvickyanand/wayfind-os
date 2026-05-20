import { NextResponse } from "next/server";
import { renderToBuffer } from "@react-pdf/renderer";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/session";
import { getSetting, SETTING_KEYS } from "@/lib/settings";
import { money } from "@/lib/currency";
import { PurchaseOrderPdf } from "@/lib/pdf-docs";

export const runtime = "nodejs";

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const user = await getSessionUser();
  if (!user) return new NextResponse("Unauthorized", { status: 401 });
  const { id } = await ctx.params;

  const sb = await prisma.supplierBooking.findUnique({
    where: { id },
    include: {
      booking: { include: { lead: true } },
    },
  });
  if (!sb) return new NextResponse("Not found", { status: 404 });
  if (!sb.poNumber)
    return new NextResponse("PO not yet issued", { status: 400 });

  const gstin = await getSetting(SETTING_KEYS.companyGstin);
  const guest = sb.booking.lead?.contactName ?? "Guest";

  const description =
    sb.notes && sb.notes.length > 0
      ? `${sb.supplierName} — ${sb.notes}`
      : sb.supplierName;

  const buf = await renderToBuffer(
    PurchaseOrderPdf({
      poNumber: sb.poNumber,
      issuedDate: (sb.poIssuedAt ?? new Date()).toLocaleDateString("en-IN"),
      supplierName: sb.supplierName,
      supplierContact: sb.contactPerson,
      supplierEmail: sb.contactEmail,
      supplierPhone: sb.contactPhone,
      service: sb.service,
      description,
      fromDate: sb.fromDate
        ? new Date(sb.fromDate).toLocaleDateString("en-IN")
        : null,
      toDate: sb.toDate
        ? new Date(sb.toDate).toLocaleDateString("en-IN")
        : null,
      costTotal: money(sb.costPrice),
      guestName: guest,
      gstin: gstin || null,
      bookingRef: sb.bookingId,
    }),
  );

  return new NextResponse(new Uint8Array(buf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${sb.poNumber.replace(/\//g, "-")}.pdf"`,
    },
  });
}
