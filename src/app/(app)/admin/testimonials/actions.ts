"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/session";
import { audit } from "@/lib/audit";
import { setToast } from "@/lib/toast";

function str(fd: FormData, key: string) {
  const v = fd.get(key);
  return typeof v === "string" ? v : "";
}

export async function createTestimonial(formData: FormData) {
  const user = await requirePermission("admin.system");
  const t = await prisma.testimonial.create({
    data: {
      clientName: str(formData, "clientName"),
      body: str(formData, "body"),
      rating: Number(formData.get("rating")) || 5,
      source: str(formData, "source") || null,
      photoUrl: str(formData, "photoUrl") || null,
      sortOrder: (await prisma.testimonial.count()) * 10,
      isActive: true,
    },
  });
  await audit(user.id, "testimonial.create", "Testimonial", t.id);
  await setToast("Testimonial added");
  revalidatePath("/admin/testimonials");
}

export async function updateTestimonial(formData: FormData) {
  const user = await requirePermission("admin.system");
  const id = str(formData, "id");
  if (!id) throw new Error("Missing id");
  await prisma.testimonial.update({
    where: { id },
    data: {
      clientName: str(formData, "clientName"),
      body: str(formData, "body"),
      rating: Number(formData.get("rating")) || 5,
      source: str(formData, "source") || null,
      sortOrder: Number(formData.get("sortOrder")) || 0,
      isActive: formData.get("isActive") === "on",
    },
  });
  await audit(user.id, "testimonial.update", "Testimonial", id);
  await setToast("Testimonial saved");
  revalidatePath("/admin/testimonials");
}

export async function deleteTestimonial(formData: FormData) {
  const user = await requirePermission("admin.system");
  const id = str(formData, "id");
  if (!id) throw new Error("Missing id");
  await prisma.testimonial.delete({ where: { id } });
  await audit(user.id, "testimonial.delete", "Testimonial", id);
  await setToast("Testimonial removed");
  revalidatePath("/admin/testimonials");
}
