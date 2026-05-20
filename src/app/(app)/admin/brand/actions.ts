"use server";

import { revalidatePath } from "next/cache";
import { requirePermission } from "@/lib/session";
import { audit } from "@/lib/audit";
import { setToast } from "@/lib/toast";
import { applyBrandPreset, updateBrand, BRAND_PRESETS } from "@/lib/brand";

function str(fd: FormData, key: string) {
  const v = fd.get(key);
  return typeof v === "string" ? v : "";
}

function safeJson<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export async function applyPreset(formData: FormData) {
  const user = await requirePermission("admin.system");
  const preset = str(formData, "preset");
  if (preset === "wayfind" || preset === "redletter") {
    await applyBrandPreset(preset);
    await audit(user.id, "brand.preset", "Brand", undefined, { preset });
    await setToast(`Applied ${BRAND_PRESETS[preset].name} preset`);
  } else {
    await setToast("Custom mode — edit individual fields below");
  }
  revalidatePath("/admin/brand");
}

export async function saveBrand(formData: FormData) {
  const user = await requirePermission("admin.system");
  await updateBrand({
    name: str(formData, "name") || undefined,
    legalName: str(formData, "legalName") || undefined,
    tagline: str(formData, "tagline") || undefined,
    tripIdPrefix: str(formData, "tripIdPrefix") || undefined,
    website: str(formData, "website") || undefined,
    instagram: str(formData, "instagram") || undefined,
    email: str(formData, "email") || undefined,
    phone: str(formData, "phone") || undefined,
    primaryColor: str(formData, "primaryColor") || undefined,
    accentColor: str(formData, "accentColor") || undefined,
    seasonLabel: str(formData, "seasonLabel") || undefined,
    logoUrl: str(formData, "logoUrl") || undefined,
    offices: safeJson(str(formData, "offices"), []),
    awards: safeJson(str(formData, "awards"), []),
    defaultWayfinder: safeJson(str(formData, "defaultWayfinder"), null),
  });
  await audit(user.id, "brand.update", "Brand", undefined);
  await setToast("Brand identity saved");
  revalidatePath("/admin/brand");
}
