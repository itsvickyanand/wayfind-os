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

export async function saveVisaApplication(
  leadId: string,
  travellerId: string,
  formData: FormData,
) {
  const user = await requirePermission("crm.leads.edit");
  const id = String(formData.get("__id") || "");
  const country = String(formData.get("country") || "").trim();
  if (!country) {
    await setToast("Country required", "warning");
    return;
  }
  const data = {
    country,
    visaType: String(formData.get("visaType") || "Tourist"),
    status: String(formData.get("status") || "not_started"),
    submittedAt: asDate(formData.get("submittedAt")),
    approvedAt: asDate(formData.get("approvedAt")),
    stampedAt: asDate(formData.get("stampedAt")),
    referenceNumber:
      String(formData.get("referenceNumber") || "").trim() || null,
    notes: String(formData.get("notes") || "").trim() || null,
  };
  if (id) {
    await prisma.visaApplication.update({ where: { id }, data });
    await audit(user.id, "visa.update", "VisaApplication", id);
    await setToast(`${country} visa updated`);
  } else {
    await prisma.visaApplication.create({ data: { ...data, travellerId } });
    await audit(user.id, "visa.create", "VisaApplication");
    await setToast(`${country} visa added`);
  }
  revalidatePath(`/crm/leads/${leadId}`);
}

export async function deleteVisaApplication(leadId: string, id: string) {
  const user = await requirePermission("crm.leads.edit");
  await prisma.visaApplication.delete({ where: { id } });
  await audit(user.id, "visa.delete", "VisaApplication", id);
  await setToast("Visa application removed", "info");
  revalidatePath(`/crm/leads/${leadId}`);
}
