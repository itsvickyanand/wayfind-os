"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/session";

export async function createTask(formData: FormData) {
  await requirePermission("operations.edit");
  const title = String(formData.get("title") || "").trim();
  if (!title) return;
  await prisma.task.create({
    data: {
      title,
      description: String(formData.get("description") || "") || null,
      priority: String(formData.get("priority") || "medium"),
      assignedToId: String(formData.get("assignedToId") || "") || null,
      dueDate: formData.get("dueDate")
        ? new Date(String(formData.get("dueDate")))
        : null,
      status: "todo",
    },
  });
  revalidatePath("/tasks");
}

export async function moveTask(taskId: string, status: string) {
  await requirePermission("operations.edit");
  await prisma.task.update({
    where: { id: taskId },
    data: {
      status,
      completedAt: status === "done" ? new Date() : null,
    },
  });
  revalidatePath("/tasks");
}
