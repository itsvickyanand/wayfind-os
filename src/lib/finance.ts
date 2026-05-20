import { prisma } from "@/lib/prisma";
import { getSetting, SETTING_KEYS } from "@/lib/settings";

export const SAC_CODE = "998552"; // Tour operator services

export type TaxBreakdown = {
  taxableValue: number;
  mode: "intra" | "inter";
  cgst: number;
  sgst: number;
  igst: number;
  rate: number;
};

// Tour packages in India are typically billed CGST+SGST (intra-state) by
// default; inter-state clients get IGST. We default to intra unless flagged.
export function computeGst(
  taxableValue: number,
  taxAmount: number,
  interState = false,
): TaxBreakdown {
  const rate =
    taxableValue > 0
      ? Math.round((taxAmount / taxableValue) * 10000) / 100
      : 0;
  if (interState) {
    return {
      taxableValue,
      mode: "inter",
      cgst: 0,
      sgst: 0,
      igst: taxAmount,
      rate,
    };
  }
  return {
    taxableValue,
    mode: "intra",
    cgst: taxAmount / 2,
    sgst: taxAmount / 2,
    igst: 0,
    rate,
  };
}

export async function nextInvoiceNumber(kind: "invoice" | "proforma" | "credit") {
  const prefix =
    (await getSetting(SETTING_KEYS.invoicePrefix)) || "WFT/2026-27";
  const tag =
    kind === "proforma" ? "PRO" : kind === "credit" ? "CRN" : "INV";
  const count = await prisma.invoice.count();
  const seq = String(count + 1).padStart(3, "0");
  return `${prefix}/${tag}/${seq}`;
}

export async function invoiceOutstanding(invoiceId: string) {
  const inv = await prisma.invoice.findUnique({
    where: { id: invoiceId },
    include: { payments: true },
  });
  if (!inv) return { paid: 0, outstanding: 0, total: 0 };
  const paid = inv.payments.reduce((s, p) => s + p.amount, 0);
  return {
    paid,
    outstanding: Math.max(0, inv.amount - paid),
    total: inv.amount,
  };
}

export function ageingBucket(dueDate: Date | null): string {
  if (!dueDate) return "current";
  const days = Math.floor(
    (Date.now() - dueDate.getTime()) / (1000 * 60 * 60 * 24),
  );
  if (days <= 0) return "current";
  if (days <= 30) return "0-30";
  if (days <= 60) return "31-60";
  if (days <= 90) return "61-90";
  return "90+";
}
