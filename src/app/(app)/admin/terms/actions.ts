"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/session";
import { audit } from "@/lib/audit";
import { setToast } from "@/lib/toast";
import { DEFAULT_POLICIES } from "@/lib/policies";

function str(fd: FormData, key: string) {
  const v = fd.get(key);
  return typeof v === "string" ? v : "";
}

export async function savePolicy(formData: FormData) {
  const user = await requirePermission("admin.system");
  const id = str(formData, "id");
  if (!id) throw new Error("Missing id");
  const title = str(formData, "title");
  const body = str(formData, "body");
  const sortOrder = Number(formData.get("sortOrder")) || 0;
  const isActive = formData.get("isActive") === "on";
  await prisma.policyDocument.update({
    where: { id },
    data: { title, body, sortOrder, isActive },
  });
  await audit(user.id, "policy.update", "PolicyDocument", id);
  await setToast("Policy section saved");
  revalidatePath("/admin/terms");
}

export async function restoreDefaults() {
  const user = await requirePermission("admin.system");
  for (const p of DEFAULT_POLICIES) {
    await prisma.policyDocument.upsert({
      where: { key: p.key },
      update: { title: p.title, body: p.body, sortOrder: p.sortOrder, isActive: true },
      create: { ...p, isActive: true },
    });
  }
  await audit(user.id, "policy.restore_defaults", "PolicyDocument", undefined);
  await setToast("Restored default T&Cs verbatim from WayFind reference");
  revalidatePath("/admin/terms");
}
