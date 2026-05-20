"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/session";
import { audit } from "@/lib/audit";
import { computeGst, nextInvoiceNumber } from "@/lib/finance";
import { notify, usersWithRole } from "@/lib/notify";
import { setToast } from "@/lib/toast";

export async function createInvoiceFromQuotation(
  quotationId: string,
  kind: "invoice" | "proforma" = "invoice",
) {
  const user = await requirePermission("invoice.create");
  const q = await prisma.quotation.findUnique({
    where: { id: quotationId },
  });
  if (!q) throw new Error("Quotation not found");

  const taxable = q.subtotal - q.discount;
  const breakdown = computeGst(taxable, q.tax);
  const due = new Date();
  due.setDate(due.getDate() + 7);

  const inv = await prisma.invoice.create({
    data: {
      quotationId: q.id,
      number: await nextInvoiceNumber(kind),
      amount: q.total,
      taxBreakdown: JSON.stringify({ ...breakdown, kind }),
      status: kind === "proforma" ? "proforma" : "issued",
      dueDate: due,
    },
  });
  await audit(user.id, `invoice.create_${kind}`, "Invoice", inv.id);
  await setToast(`${kind === "proforma" ? "Proforma" : "Tax invoice"} ${inv.number} issued`);
  redirect(`/invoices/${inv.id}`);
}

export async function recordPayment(
  invoiceId: string,
  formData: FormData,
) {
  const user = await requirePermission("invoice.mark_paid");
  const amount = Number(formData.get("amount")) || 0;
  if (amount <= 0) return;

  await prisma.payment.create({
    data: {
      invoiceId,
      amount,
      method: String(formData.get("method") || "bank"),
      reference: String(formData.get("reference") || "") || null,
      recordedBy: user.id,
    },
  });

  const inv = await prisma.invoice.findUnique({
    where: { id: invoiceId },
    include: { payments: true },
  });
  if (inv) {
    const paid = inv.payments.reduce((s, p) => s + p.amount, 0);
    const status =
      paid >= inv.amount ? "paid" : paid > 0 ? "partial" : inv.status;
    await prisma.invoice.update({
      where: { id: invoiceId },
      data: { status },
    });
  }
  await audit(user.id, "invoice.payment", "Invoice", invoiceId, { amount });
  await setToast(`Payment of ₹${amount.toLocaleString("en-IN")} recorded`);
  const finance = await usersWithRole(["Finance Executive", "Admin"]);
  await notify(
    finance,
    "payment.received",
    `Payment of ₹${amount.toLocaleString("en-IN")} recorded on ${
      inv?.number ?? "invoice"
    }`,
    `/invoices/${invoiceId}`,
  );
  revalidatePath(`/invoices/${invoiceId}`);
}

export async function voidInvoice(invoiceId: string) {
  const user = await requirePermission("invoice.void");
  await prisma.invoice.update({
    where: { id: invoiceId },
    data: { status: "void" },
  });
  await audit(user.id, "invoice.void", "Invoice", invoiceId);
  await setToast("Invoice voided", "warning");
  revalidatePath(`/invoices/${invoiceId}`);
}

export async function createManualInvoice(formData: FormData) {
  const user = await requirePermission("invoice.create");
  const leadId = String(formData.get("leadId") || "");
  if (!leadId) throw new Error("Lead required");

  const description = String(formData.get("description") || "Custom service");
  const amountInr = Number(formData.get("amount")) || 0;
  const gstRate = Number(formData.get("gstRate")) || 5;
  const kind = String(formData.get("kind") || "invoice") as
    | "invoice"
    | "proforma"
    | "credit";
  const currency = String(formData.get("currency") || "INR");
  const fxRate = Number(formData.get("fxRate")) || 1;

  // Signed amount: credit notes are negative; proforma/invoice are positive.
  const signedAmount = kind === "credit" ? -Math.abs(amountInr) : amountInr;
  const taxableValue = signedAmount;
  const tax = (taxableValue * gstRate) / 100;
  const total = Math.round(taxableValue + tax);

  // Synthesise a Quotation row so the Invoice's FK stays satisfied. Hidden
  // from the main quotations list via the `internal_manual` status.
  const stub = await prisma.quotation.create({
    data: {
      leadId,
      number: `WFT/Q-INT/${Date.now().toString().slice(-6)}`,
      status: "internal_manual",
      lineItems: JSON.stringify([
        { category: kind, detail: description, amount: signedAmount },
      ]),
      subtotal: taxableValue,
      discount: 0,
      tax,
      total,
      currency,
      fxRate,
    },
  });

  const bd = computeGst(taxableValue, tax);
  const due = new Date();
  due.setDate(due.getDate() + 7);

  const inv = await prisma.invoice.create({
    data: {
      quotationId: stub.id,
      number: await nextInvoiceNumber(kind),
      amount: total,
      currency,
      fxRate,
      taxBreakdown: JSON.stringify({ ...bd, kind, description }),
      status: kind === "proforma" ? "proforma" : "issued",
      dueDate: due,
    },
  });
  await audit(user.id, `invoice.manual_${kind}`, "Invoice", inv.id);
  await setToast(
    `${kind === "proforma" ? "Proforma" : kind === "credit" ? "Credit note" : "Tax invoice"} ${inv.number} created`,
  );
  redirect(`/invoices/${inv.id}`);
}

export async function createCreditNote(invoiceId: string) {
  const user = await requirePermission("invoice.create");
  const src = await prisma.invoice.findUnique({
    where: { id: invoiceId },
  });
  if (!src) throw new Error("Not found");
  let bd: Record<string, unknown> = {};
  try {
    bd = src.taxBreakdown ? JSON.parse(src.taxBreakdown) : {};
  } catch {}
  const note = await prisma.invoice.create({
    data: {
      quotationId: src.quotationId,
      number: await nextInvoiceNumber("credit"),
      amount: -Math.abs(src.amount),
      taxBreakdown: JSON.stringify({ ...bd, kind: "credit", against: src.number }),
      status: "issued",
    },
  });
  await audit(user.id, "invoice.credit_note", "Invoice", note.id);
  await setToast(`Credit note ${note.number} issued`);
  redirect(`/invoices/${note.id}`);
}
