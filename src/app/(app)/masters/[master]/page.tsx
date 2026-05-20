import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getMaster } from "@/lib/masters";
import { requirePermission, can } from "@/lib/session";
import { PageHeader } from "@/components/ui";
import { MasterManager } from "@/components/master-manager";
import { saveMaster, deleteMaster, importMasterCsv } from "./actions";

export default async function MasterPage({
  params,
}: {
  params: Promise<{ master: string }>;
}) {
  const { master } = await params;
  const cfg = getMaster(master);
  if (!cfg) notFound();

  await requirePermission("masters.view");
  const canEdit = await can("masters.edit");

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const rows = await (prisma as any)[cfg.model].findMany({
    where: { deletedAt: null },
    orderBy: { createdAt: "desc" },
  });

  const needsDestinations = cfg.fields.some((f) => f.type === "destination");
  const destinations = needsDestinations
    ? await prisma.destination.findMany({
        where: { deletedAt: null },
        select: { id: true, name: true },
        orderBy: { name: "asc" },
      })
    : [];

  const saveAction = saveMaster.bind(null, master);
  const deleteAction = deleteMaster.bind(null, master);
  const importAction = importMasterCsv.bind(null, master);

  return (
    <div>
      <PageHeader
        title={cfg.label}
        subtitle="System master — feeds the itinerary builder and quotation engine"
      />
      <MasterManager
        cfg={cfg}
        rows={rows}
        destinations={destinations}
        canEdit={canEdit}
        saveAction={saveAction}
        deleteAction={deleteAction}
        importAction={canEdit ? importAction : undefined}
      />
    </div>
  );
}
