"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getMaster } from "@/lib/masters";
import { coerceMasterData } from "@/lib/form";
import { requirePermission } from "@/lib/session";
import { audit } from "@/lib/audit";
import { parseCsv } from "@/lib/csv";
import { setToast } from "@/lib/toast";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function model(name: string): any {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (prisma as any)[name];
}

export async function saveMaster(slug: string, formData: FormData) {
  const user = await requirePermission("masters.edit");
  const cfg = getMaster(slug);
  if (!cfg) throw new Error("Unknown master");

  const id = formData.get("__id");
  const data = coerceMasterData(cfg.fields, formData);

  if (typeof id === "string" && id) {
    await model(cfg.model).update({ where: { id }, data });
    await audit(user.id, `${cfg.model}.update`, cfg.singular, id);
    await setToast(`${cfg.singular} updated`);
  } else {
    const created = await model(cfg.model).create({ data });
    await audit(user.id, `${cfg.model}.create`, cfg.singular, created.id);
    await setToast(`${cfg.singular} created`);
  }
  revalidatePath(`/masters/${slug}`);
}

export async function importMasterCsv(slug: string, formData: FormData) {
  const user = await requirePermission("masters.edit");
  const cfg = getMaster(slug);
  if (!cfg) throw new Error("Unknown master");

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return;
  const text = await file.text();
  const rows = parseCsv(text);

  // Build a name → id map for destination FKs (case-insensitive).
  const needsDest = cfg.fields.some((f) => f.type === "destination");
  const destByName = needsDest
    ? new Map(
        (
          await prisma.destination.findMany({
            where: { deletedAt: null },
            select: { id: true, name: true },
          })
        ).map((d) => [d.name.toLowerCase(), d.id]),
      )
    : new Map<string, string>();

  let created = 0;
  let skipped = 0;
  for (const row of rows) {
    const data: Record<string, unknown> = {};
    let skip = false;
    for (const f of cfg.fields) {
      const raw =
        row[f.name] ??
        (f.type === "destination" ? row.destination ?? row.destinationName : undefined);
      if (raw === "" || raw === undefined) continue;
      if (f.type === "destination") {
        // Accept either the id directly or a destination name to resolve.
        if (destByName.has(String(raw).toLowerCase())) {
          data[f.name] = destByName.get(String(raw).toLowerCase());
        } else if (typeof raw === "string" && raw.length >= 20) {
          // Looks like a cuid — pass through.
          data[f.name] = raw;
        } else {
          skip = true;
          break;
        }
      } else if (f.type === "number") {
        const n = Number(raw);
        if (Number.isFinite(n)) data[f.name] = n;
      } else if (f.type === "boolean") {
        data[f.name] = /^(1|true|yes|y)$/i.test(raw);
      } else if (f.type === "date") {
        const d = new Date(raw);
        if (!isNaN(d.getTime())) data[f.name] = d;
      } else {
        data[f.name] = raw;
      }
    }
    if (skip || Object.keys(data).length === 0) {
      skipped++;
      continue;
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await (prisma as any)[cfg.model].create({ data });
    created++;
  }
  await audit(user.id, `${cfg.model}.import`, cfg.singular, undefined, {
    created,
    skipped,
  });
  await setToast(
    `Imported ${created} row${created === 1 ? "" : "s"}${
      skipped ? `, skipped ${skipped}` : ""
    }`,
    skipped > 0 && created === 0 ? "warning" : "success",
  );
  revalidatePath(`/masters/${slug}`);
}

export async function deleteMaster(slug: string, id: string) {
  const user = await requirePermission("masters.edit");
  const cfg = getMaster(slug);
  if (!cfg) throw new Error("Unknown master");
  await model(cfg.model).update({
    where: { id },
    data: { deletedAt: new Date(), status: "inactive" },
  });
  await audit(user.id, `${cfg.model}.delete`, cfg.singular, id);
  await setToast(`${cfg.singular} deleted`, "info");
  revalidatePath(`/masters/${slug}`);
}
