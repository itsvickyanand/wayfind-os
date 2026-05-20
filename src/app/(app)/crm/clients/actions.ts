"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/session";
import { audit } from "@/lib/audit";

export async function updateClient(id: string, formData: FormData) {
  const user = await requirePermission("crm.clients.edit");
  const bDay = String(formData.get("birthday") || "");
  const aDay = String(formData.get("anniversary") || "");
  const primary = String(formData.get("primaryClientId") || "");

  await prisma.client.update({
    where: { id },
    data: {
      name: String(formData.get("name") || "") || undefined,
      email: String(formData.get("email") || "") || null,
      phone: String(formData.get("phone") || "") || null,
      city: String(formData.get("city") || "") || null,
      loyaltyTier:
        String(formData.get("loyaltyTier") || "") || undefined,
      birthday: bDay ? new Date(bDay) : null,
      anniversary: aDay ? new Date(aDay) : null,
      primaryClientId: primary && primary !== id ? primary : null,
    },
  });
  await audit(user.id, "client.update", "Client", id);
  revalidatePath(`/crm/clients/${id}`);
}
