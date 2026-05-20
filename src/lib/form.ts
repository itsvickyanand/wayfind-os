import type { MasterField } from "@/lib/masters";

export function coerceMasterData(
  fields: MasterField[],
  formData: FormData,
): Record<string, unknown> {
  const data: Record<string, unknown> = {};
  for (const f of fields) {
    const raw = formData.get(f.name);
    if (f.type === "boolean") {
      data[f.name] = raw === "on" || raw === "true";
      continue;
    }
    if (raw === null || raw === "") {
      data[f.name] = f.type === "number" ? 0 : null;
      continue;
    }
    if (f.type === "number") {
      const n = Number(raw);
      data[f.name] = Number.isFinite(n) ? n : 0;
    } else if (f.type === "date") {
      const d = new Date(String(raw));
      data[f.name] = isNaN(d.getTime()) ? null : d;
    } else {
      data[f.name] = String(raw);
    }
  }
  return data;
}
