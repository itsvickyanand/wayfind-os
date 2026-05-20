import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/session";
import { PageHeader, Card, Badge } from "@/components/ui";

export default async function RolesPage() {
  await requirePermission("admin.roles");
  const roles = await prisma.role.findMany({ orderBy: { name: "asc" } });

  return (
    <div>
      <PageHeader
        title="Roles"
        subtitle="Permission atoms per role (least-privilege by default)"
      />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {roles.map((r) => {
          let perms: string[] = [];
          try {
            perms = JSON.parse(r.permissions);
          } catch {}
          return (
            <Card key={r.id}>
              <div className="flex items-center justify-between">
                <div className="font-semibold text-zinc-800">{r.name}</div>
                {r.isSystem && <Badge color="amber">System</Badge>}
              </div>
              <div className="mb-3 text-xs text-zinc-500">
                {r.description}
              </div>
              <div className="flex flex-wrap gap-1">
                {perms.map((p) => (
                  <span
                    key={p}
                    className="rounded bg-zinc-100 px-1.5 py-0.5 text-[11px] text-zinc-600"
                  >
                    {p}
                  </span>
                ))}
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
