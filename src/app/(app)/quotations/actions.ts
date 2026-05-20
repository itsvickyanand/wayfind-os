"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/session";
import { audit } from "@/lib/audit";
import { priceItinerary, type ItineraryDayInput } from "@/lib/pricing";
import { notify, usersWithRole } from "@/lib/notify";
import { setToast } from "@/lib/toast";

const DISCOUNT_THRESHOLD_PCT = 10;

async function nextQuotationNumber() {
  const count = await prisma.quotation.count();
  const seq = String(count + 1).padStart(3, "0");
  return `WFT/Q/2026-27/${seq}`;
}

export async function createQuotationFromItinerary(itineraryId: string) {
  const user = await requirePermission("quotation.create");
  const it = await prisma.itinerary.findUnique({
    where: { id: itineraryId },
    include: { days: true, lead: true },
  });
  if (!it) throw new Error("Itinerary not found");

  const destIds: string[] = it.destinationIds
    ? JSON.parse(it.destinationIds)
    : [];
  const destType = await prisma.destination.findFirst({
    where: { id: { in: destIds } },
  });
  const dayInputs: ItineraryDayInput[] = it.days.map((d) => {
    let items: { activityIds?: string[] } = {};
    try {
      items = d.items ? JSON.parse(d.items) : {};
    } catch {}
    return { hotelId: d.hotelId, activityIds: items.activityIds ?? [] };
  });

  const price = await priceItinerary(
    dayInputs,
    {
      adults: it.lead.paxAdults,
      children: it.lead.paxChildren,
      infants: it.lead.paxInfants,
    },
    destType?.type === "international" ? "international" : "domestic",
  );

  const lineItems = [
    {
      category: "Accommodation",
      detail: `${it.days.filter((d) => d.hotelId).length} nights`,
      amount: price.breakdown.accommodation,
    },
    {
      category: "Activities & Experiences",
      detail: `${it.lead.paxAdults}A ${it.lead.paxChildren}C`,
      amount: price.breakdown.activities,
    },
  ];

  const validity = new Date();
  validity.setDate(validity.getDate() + 14);

  const q = await prisma.quotation.create({
    data: {
      leadId: it.leadId,
      itineraryId: it.id,
      number: await nextQuotationNumber(),
      status: "draft",
      lineItems: JSON.stringify(lineItems),
      subtotal: price.cost + price.markup,
      discount: 0,
      tax: price.tax,
      total: price.total,
      validityDate: validity,
    },
  });
  await prisma.lead.update({
    where: { id: it.leadId },
    data: { stage: "quotation_sent" },
  });
  await audit(user.id, "quotation.create", "Quotation", q.id);
  await setToast(`Quotation ${q.number} created`);
  redirect(`/quotations/${q.id}`);
}

export async function applyDiscount(quotationId: string, formData: FormData) {
  const user = await requirePermission("quotation.create");
  const q = await prisma.quotation.findUnique({ where: { id: quotationId } });
  if (!q) throw new Error("Not found");

  const discount = Math.max(0, Number(formData.get("discount")) || 0);
  const pct = q.subtotal > 0 ? (discount / q.subtotal) * 100 : 0;
  const canOverride = await requirePermissionSafe(
    "quotation.discount_override",
  );

  if (pct > DISCOUNT_THRESHOLD_PCT && !canOverride) {
    await prisma.quotation.update({
      where: { id: quotationId },
      data: { discount, status: "pending_discount_approval" },
    });
    await audit(user.id, "quotation.discount_pending", "Quotation", q.id, {
      pct,
    });
    await setToast("Discount routed for manager approval", "warning");
    const approvers = await usersWithRole(["Sales Manager", "Admin"]);
    await notify(
      approvers,
      "quotation.discount_approval",
      `Discount approval needed on ${q.number} (${pct.toFixed(1)}%)`,
      `/quotations/${q.id}`,
    );
    revalidatePath(`/quotations/${quotationId}`);
    return;
  }

  const taxed = (q.subtotal - discount) * (q.tax / (q.subtotal || 1));
  const total = Math.round(q.subtotal - discount + taxed);
  await prisma.quotation.update({
    where: { id: quotationId },
    data: { discount, total },
  });
  await audit(user.id, "quotation.discount", "Quotation", q.id, { discount });
  await setToast(
    discount > 0 ? "Discount applied" : "Discount cleared",
    "success",
  );
  revalidatePath(`/quotations/${quotationId}`);
}

async function requirePermissionSafe(perm: string): Promise<boolean> {
  const { getSessionUser } = await import("@/lib/session");
  const { hasPermission } = await import("@/lib/rbac");
  const u = await getSessionUser();
  return hasPermission(
    u?.permissions,
    perm as Parameters<typeof hasPermission>[1],
  );
}

export async function setQuotationStatus(
  quotationId: string,
  status: string,
) {
  const user = await requirePermission("quotation.create");
  await prisma.quotation.update({
    where: { id: quotationId },
    data: { status },
  });
  if (status === "accepted") {
    const q = await prisma.quotation.findUnique({
      where: { id: quotationId },
    });
    if (q)
      await prisma.lead.update({
        where: { id: q.leadId },
        data: { stage: "booking_confirmed" },
      });
  }
  await audit(user.id, "quotation.status", "Quotation", quotationId, {
    status,
  });
  await setToast(`Status set to ${status.replace(/_/g, " ")}`);
  revalidatePath(`/quotations/${quotationId}`);
}

export async function setQuotationCurrency(
  quotationId: string,
  formData: FormData,
) {
  const user = await requirePermission("quotation.create");
  const currency = String(formData.get("currency") || "INR");
  const fxRate = Number(formData.get("fxRate")) || 1;
  await prisma.quotation.update({
    where: { id: quotationId },
    data: { currency, fxRate },
  });
  // Mirror to any open invoice on the same quotation so print/display stay
  // consistent.
  await prisma.invoice.updateMany({
    where: { quotationId, status: { in: ["issued", "proforma", "partial"] } },
    data: { currency, fxRate },
  });
  await audit(user.id, "quotation.currency", "Quotation", quotationId, {
    currency,
    fxRate,
  });
  await setToast(`Currency set to ${currency}`);
  revalidatePath(`/quotations/${quotationId}`);
}

export async function approveDiscount(quotationId: string) {
  const user = await requirePermission("quotation.approve");
  const q = await prisma.quotation.findUnique({ where: { id: quotationId } });
  if (!q) throw new Error("Not found");
  const taxed = (q.subtotal - q.discount) * (q.tax / (q.subtotal || 1));
  await prisma.quotation.update({
    where: { id: quotationId },
    data: {
      status: "approved",
      total: Math.round(q.subtotal - q.discount + taxed),
      approvedById: user.id,
    },
  });
  await audit(user.id, "quotation.discount_approved", "Quotation", q.id);
  await setToast("Discount approved");
  revalidatePath(`/quotations/${quotationId}`);
}
