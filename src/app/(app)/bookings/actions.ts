"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/session";
import { audit } from "@/lib/audit";
import { CHECKLIST_ITEMS } from "@/lib/ops";
import { setToast } from "@/lib/toast";

export async function setBookingDates(
  bookingId: string,
  formData: FormData,
) {
  const user = await requirePermission("operations.edit");
  const dep = String(formData.get("departureDate") || "");
  const ret = String(formData.get("returnDate") || "");
  await prisma.booking.update({
    where: { id: bookingId },
    data: {
      departureDate: dep ? new Date(dep) : null,
      returnDate: ret ? new Date(ret) : null,
    },
  });
  await audit(user.id, "booking.dates", "Booking", bookingId);
  await setToast("Trip dates updated");
  revalidatePath(`/bookings/${bookingId}`);
  revalidatePath(`/bookings/calendar`);
}

export async function setBookingStatus(
  bookingId: string,
  status: string,
) {
  const user = await requirePermission("operations.edit");
  await prisma.booking.update({
    where: { id: bookingId },
    data: { status },
  });
  await audit(user.id, "booking.status", "Booking", bookingId, { status });
  await setToast(`Booking moved to ${status.replace(/_/g, " ")}`);
  revalidatePath(`/bookings/${bookingId}`);
}

export async function toggleChecklist(
  bookingId: string,
  key: string,
) {
  await requirePermission("operations.edit");
  const b = await prisma.booking.findUnique({ where: { id: bookingId } });
  if (!b) return;
  let cl: Record<string, boolean> = {};
  try {
    cl = b.checklist ? JSON.parse(b.checklist) : {};
  } catch {}
  cl[key] = !cl[key];
  await prisma.booking.update({
    where: { id: bookingId },
    data: { checklist: JSON.stringify(cl) },
  });
  revalidatePath(`/bookings/${bookingId}`);
}

export async function generateChecklistTasks(bookingId: string) {
  const user = await requirePermission("operations.edit");
  const existing = await prisma.task.count({ where: { bookingId } });
  if (existing > 0) {
    revalidatePath(`/bookings/${bookingId}`);
    return;
  }
  await prisma.task.createMany({
    data: CHECKLIST_ITEMS.map((c) => ({
      bookingId,
      title: `Arrange ${c}`,
      status: "todo",
      priority: c === "visa" || c === "hotels" ? "high" : "medium",
    })),
  });
  await audit(user.id, "booking.gen_tasks", "Booking", bookingId);
  revalidatePath(`/bookings/${bookingId}`);
}

export async function logVendorCost(
  bookingId: string,
  formData: FormData,
) {
  const user = await requirePermission("operations.edit");
  const vendor = String(formData.get("vendor") || "").trim();
  const cost = Number(formData.get("cost")) || 0;
  const status = String(formData.get("confirmation") || "pending");
  if (!vendor) return;
  await prisma.task.create({
    data: {
      bookingId,
      title: `Vendor: ${vendor} — ₹${cost.toLocaleString("en-IN")}`,
      description: `Confirmation: ${status}`,
      status: status === "confirmed" ? "done" : "in_progress",
      priority: "medium",
    },
  });
  await audit(user.id, "booking.vendor_cost", "Booking", bookingId, {
    vendor,
    cost,
  });
  revalidatePath(`/bookings/${bookingId}`);
}
