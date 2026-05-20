import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/session";
import { hasPermission } from "@/lib/rbac";

function esc(s: string) {
  return `"${String(s).replace(/"/g, '""')}"`;
}

export async function GET(req: NextRequest) {
  const user = await getSessionUser();
  if (!hasPermission(user?.permissions, "invoice.export")) {
    return new NextResponse("Forbidden", { status: 403 });
  }

  const format = req.nextUrl.searchParams.get("format") ?? "csv";
  const invoices = await prisma.invoice.findMany({
    include: {
      payments: true,
      quotation: { include: { lead: { select: { contactName: true } } } },
    },
    orderBy: { createdAt: "asc" },
  });

  if (format === "tally") {
    const vouchers = invoices
      .map((iv) => {
        const date = new Date(iv.createdAt)
          .toISOString()
          .slice(0, 10)
          .replace(/-/g, "");
        return `<VOUCHER VCHTYPE="Sales" ACTION="Create">
  <DATE>${date}</DATE>
  <VOUCHERNUMBER>${iv.number}</VOUCHERNUMBER>
  <PARTYLEDGERNAME>${iv.quotation.lead.contactName}</PARTYLEDGERNAME>
  <AMOUNT>${iv.amount.toFixed(2)}</AMOUNT>
</VOUCHER>`;
      })
      .join("\n");
    const xml = `<ENVELOPE><BODY><IMPORTDATA><REQUESTDATA>\n${vouchers}\n</REQUESTDATA></IMPORTDATA></BODY></ENVELOPE>`;
    return new NextResponse(xml, {
      headers: {
        "Content-Type": "application/xml",
        "Content-Disposition": 'attachment; filename="tally-export.xml"',
      },
    });
  }

  const header =
    "Invoice,Date,Client,Amount,Paid,Outstanding,Status\n";
  const lines = invoices
    .map((iv) => {
      const paid = iv.payments.reduce((s, p) => s + p.amount, 0);
      return [
        esc(iv.number),
        new Date(iv.createdAt).toISOString().slice(0, 10),
        esc(iv.quotation.lead.contactName),
        iv.amount.toFixed(2),
        paid.toFixed(2),
        Math.max(0, iv.amount - paid).toFixed(2),
        iv.status,
      ].join(",");
    })
    .join("\n");

  return new NextResponse(header + lines, {
    headers: {
      "Content-Type": "text/csv",
      "Content-Disposition": 'attachment; filename="invoices-export.csv"',
    },
  });
}
