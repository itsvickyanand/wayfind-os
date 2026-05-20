"use server";

import { revalidatePath } from "next/cache";
import { writeFile, mkdir } from "fs/promises";
import path from "path";
import { randomBytes } from "crypto";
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

export async function saveTraveller(leadId: string, formData: FormData) {
  const user = await requirePermission("crm.leads.edit");
  const id = String(formData.get("__id") || "");

  let passportImageUrl: string | undefined;
  const file = formData.get("passportImage");
  if (file instanceof File && file.size > 0) {
    const dir = path.join(process.cwd(), "public", "uploads", "passports");
    await mkdir(dir, { recursive: true });
    const safe = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const fname = `${randomBytes(8).toString("hex")}-${safe}`;
    await writeFile(
      path.join(dir, fname),
      Buffer.from(await file.arrayBuffer()),
    );
    passportImageUrl = `/uploads/passports/${fname}`;
  }

  const data = {
    firstName: String(formData.get("firstName") || "").trim(),
    lastName: String(formData.get("lastName") || "").trim(),
    type: String(formData.get("type") || "adult"),
    gender: asString(formData.get("gender")),
    dateOfBirth: asDate(formData.get("dateOfBirth")),
    nationality: asString(formData.get("nationality")),
    passportNumber: asString(formData.get("passportNumber")),
    passportExpiry: asDate(formData.get("passportExpiry")),
    dietary: asString(formData.get("dietary")),
    allergies: asString(formData.get("allergies")),
    specialRequirements: asString(formData.get("specialRequirements")),
    specialOccasion: asString(formData.get("specialOccasion")),
    isPrimary: formData.get("isPrimary") === "on",
    ...(passportImageUrl ? { passportImageUrl } : {}),
  };

  if (!data.firstName || !data.lastName) {
    await setToast("First and last name are required", "warning");
    return;
  }

  if (id) {
    await prisma.traveller.update({ where: { id }, data });
    await audit(user.id, "traveller.update", "Traveller", id);
    await setToast("Traveller updated");
  } else {
    const created = await prisma.traveller.create({
      data: { ...data, leadId },
    });
    await audit(user.id, "traveller.create", "Traveller", created.id);
    await setToast("Traveller added");
  }

  // If primary toggled, demote others.
  if (data.isPrimary) {
    await prisma.traveller.updateMany({
      where: {
        leadId,
        isPrimary: true,
        ...(id ? { NOT: { id } } : {}),
      },
      data: { isPrimary: false },
    });
  }

  revalidatePath(`/crm/leads/${leadId}`);
}

export async function deleteTraveller(leadId: string, id: string) {
  const user = await requirePermission("crm.leads.edit");
  await prisma.traveller.delete({ where: { id } });
  await audit(user.id, "traveller.delete", "Traveller", id);
  await setToast("Traveller removed", "info");
  revalidatePath(`/crm/leads/${leadId}`);
}
