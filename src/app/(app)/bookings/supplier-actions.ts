"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/session";
import { audit } from "@/lib/audit";
import { setToast } from "@/lib/toast";

function asDate(v: FormDataEntryValue | null): Date | null {
  if (!v) return null;
  const d = new Date(String(v));
  return isNaN(d.getTime()) ? null : d;
}
function asString(v: FormDataEntryValue | null): string | null {
  if (!v) return null;
  const s = String(v).trim();
  return s ? s : null;
}
function asFloat(v: FormDataEntryValue | null): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

export async function saveSupplierBooking(
  bookingId: string,
  formData: FormData,
) {
  const user = await requirePermission("operations.edit");
  const id = String(formData.get("__id") || "");
  const supplierName = String(formData.get("supplierName") || "").trim();
  if (!supplierName) {
    await setToast("Supplier name is required", "warning");
    return;
  }

  const data = {
    service: String(formData.get("service") || "hotel"),
    supplierName,
    contactPerson: asString(formData.get("contactPerson")),
    contactEmail: asString(formData.get("contactEmail")),
    contactPhone: asString(formData.get("contactPhone")),
    confirmationNumber: asString(formData.get("confirmationNumber")),
    status: String(formData.get("status") || "pending"),
    fromDate: asDate(formData.get("fromDate")),
    toDate: asDate(formData.get("toDate")),
    sellPrice: asFloat(formData.get("sellPrice")),
    costPrice: asFloat(formData.get("costPrice")),
    notes: asString(formData.get("notes")),
  };

  if (id) {
    await prisma.supplierBooking.update({ where: { id }, data });
    await audit(user.id, "supplier.update", "SupplierBooking", id);
    await setToast(
      data.status === "confirmed"
        ? `${data.supplierName} confirmed`
        : "Supplier booking saved",
    );
  } else {
    const created = await prisma.supplierBooking.create({
      data: { ...data, bookingId },
    });
    await audit(user.id, "supplier.create", "SupplierBooking", created.id);
    await setToast(`${data.supplierName} added`);
  }
  revalidatePath(`/bookings/${bookingId}`);
}

export async function deleteSupplierBooking(
  bookingId: string,
  id: string,
) {
  const user = await requirePermission("operations.edit");
  await prisma.supplierBooking.delete({ where: { id } });
  await audit(user.id, "supplier.delete", "SupplierBooking", id);
  await setToast("Supplier booking removed", "info");
  revalidatePath(`/bookings/${bookingId}`);
}

export async function issuePo(bookingId: string, id: string) {
  const user = await requirePermission("operations.edit");
  const existing = await prisma.supplierBooking.findUnique({ where: { id } });
  if (!existing) throw new Error("Not found");

  let poNumber = existing.poNumber;
  if (!poNumber) {
    const count = await prisma.supplierBooking.count({
      where: { poNumber: { not: null } },
    });
    const seq = String(count + 1).padStart(3, "0");
    poNumber = `WFT/PO/2026-27/${seq}`;
  }
  await prisma.supplierBooking.update({
    where: { id },
    data: { poNumber, poIssuedAt: new Date() },
  });
  await audit(user.id, "supplier.po_issued", "SupplierBooking", id, {
    poNumber,
  });
  await setToast(`PO ${poNumber} issued`);
  revalidatePath(`/bookings/${bookingId}`);
}

export async function generateSupplierRowsFromItinerary(bookingId: string) {
  const user = await requirePermission("operations.edit");
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: { lead: true },
  });
  if (!booking || !booking.leadId) {
    await setToast("Booking has no linked lead", "warning");
    return;
  }

  const itinerary = await prisma.itinerary.findFirst({
    where: { leadId: booking.leadId, status: { not: "archived" } },
    orderBy: { createdAt: "desc" },
    include: { days: { orderBy: { dayNumber: "asc" } } },
  });
  if (!itinerary) {
    await setToast("No itinerary found on this lead", "warning");
    return;
  }

  const hotelIds = Array.from(
    new Set(itinerary.days.map((d) => d.hotelId).filter(Boolean) as string[]),
  );
  const activityIds = Array.from(
    new Set(
      itinerary.days.flatMap((d) => {
        try {
          const items = d.items ? JSON.parse(d.items) : {};
          return (items.activityIds ?? []) as string[];
        } catch {
          return [];
        }
      }),
    ),
  );
  const [hotels, activities] = await Promise.all([
    prisma.hotel.findMany({ where: { id: { in: hotelIds } } }),
    prisma.activity.findMany({ where: { id: { in: activityIds } } }),
  ]);
  const hotelMap = new Map(hotels.map((h) => [h.id, h]));
  const actMap = new Map(activities.map((a) => [a.id, a]));

  const lead = booking.lead;
  const paxTotal = (lead?.paxAdults ?? 2) + (lead?.paxChildren ?? 0);
  const rooms = Math.max(1, Math.ceil(paxTotal / 2));

  // Compute per-hotel night counts from contiguous days using that hotel.
  const stayRanges = new Map<
    string,
    { from: Date | null; to: Date | null; nights: number }
  >();
  let cursor: Date | null = booking.departureDate ?? null;
  for (const d of itinerary.days) {
    const dayStart = cursor ? new Date(cursor) : null;
    const dayEnd = cursor
      ? new Date(cursor.getTime() + 24 * 60 * 60 * 1000)
      : null;
    if (d.hotelId) {
      const range = stayRanges.get(d.hotelId);
      if (!range) {
        stayRanges.set(d.hotelId, {
          from: dayStart,
          to: dayEnd,
          nights: 1,
        });
      } else {
        if (dayEnd) range.to = dayEnd;
        range.nights += 1;
      }
    }
    if (cursor) cursor = new Date(cursor.getTime() + 24 * 60 * 60 * 1000);
  }

  const existingNames = new Set(
    (
      await prisma.supplierBooking.findMany({
        where: { bookingId },
        select: { supplierName: true },
      })
    ).map((s) => s.supplierName),
  );

  let created = 0;
  for (const [hid, range] of stayRanges) {
    const h = hotelMap.get(hid);
    if (!h || existingNames.has(h.name)) continue;
    const sell = h.contractedRate * rooms * range.nights;
    await prisma.supplierBooking.create({
      data: {
        bookingId,
        service: "hotel",
        hotelId: h.id,
        supplierName: h.name,
        status: "pending",
        fromDate: range.from ?? undefined,
        toDate: range.to ?? undefined,
        sellPrice: sell,
        costPrice: Math.round(sell * 0.8),
      },
    });
    created++;
  }
  for (const aid of activityIds) {
    const a = actMap.get(aid);
    if (!a) continue;
    const supplierName = `${a.name} — operator`;
    if (existingNames.has(supplierName)) continue;
    const sell =
      a.priceAdult * (lead?.paxAdults ?? 2) +
      a.priceChild * (lead?.paxChildren ?? 0);
    await prisma.supplierBooking.create({
      data: {
        bookingId,
        service: "activity",
        activityId: a.id,
        supplierName,
        status: "pending",
        sellPrice: sell,
        costPrice: Math.round(sell * 0.8),
      },
    });
    created++;
  }

  await audit(user.id, "supplier.generate", "Booking", bookingId, {
    created,
  });
  await setToast(
    created > 0
      ? `Created ${created} supplier row${created === 1 ? "" : "s"} from itinerary`
      : "Already in sync with the itinerary",
    created > 0 ? "success" : "info",
  );
  revalidatePath(`/bookings/${bookingId}`);
}

export async function recordVendorPayment(
  bookingId: string,
  id: string,
  formData: FormData,
) {
  const user = await requirePermission("invoice.mark_paid");
  const amount = Number(formData.get("amount")) || 0;
  if (amount <= 0) {
    await setToast("Enter an amount to record", "warning");
    return;
  }
  const sb = await prisma.supplierBooking.findUnique({ where: { id } });
  if (!sb) throw new Error("Not found");
  const newTotal = (sb.paidToVendor ?? 0) + amount;
  await prisma.supplierBooking.update({
    where: { id },
    data: { paidToVendor: newTotal, paidAt: new Date() },
  });
  await audit(user.id, "supplier.vendor_paid", "SupplierBooking", id, {
    amount,
    total: newTotal,
  });
  await setToast(
    `Recorded ₹${Math.round(amount).toLocaleString("en-IN")} paid to ${sb.supplierName}`,
  );
  revalidatePath(`/bookings/${bookingId}`);
  revalidatePath(`/vendors/payouts`);
}

export async function setSupplierStatus(
  bookingId: string,
  id: string,
  status: string,
) {
  const user = await requirePermission("operations.edit");
  await prisma.supplierBooking.update({ where: { id }, data: { status } });
  await audit(user.id, "supplier.status", "SupplierBooking", id, { status });
  await setToast(`Status set to ${status}`);
  revalidatePath(`/bookings/${bookingId}`);
}
