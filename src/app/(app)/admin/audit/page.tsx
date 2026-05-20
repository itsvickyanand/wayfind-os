import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/session";
import { PageHeader, Card, Badge, EmptyState } from "@/components/ui";

export default async function AuditPage({
  searchParams,
}: {
  searchParams: Promise<{ entity?: string }>;
}) {
  await requirePermission("reports.audit_log");
  const { entity } = await searchParams;

  const [entries, entities] = await Promise.all([
    prisma.auditLog.findMany({
      where: entity ? { entity } : undefined,
      orderBy: { createdAt: "desc" },
      take: 200,
      include: { user: { select: { name: true } } },
    }),
    prisma.auditLog.groupBy({
      by: ["entity"],
      _count: { _all: true },
      orderBy: { entity: "asc" },
    }),
  ]);

  return (
    <div>
      <PageHeader
        eyebrow="Administration"
        title="Audit Log"
        subtitle="Sensitive operations across the platform"
      />

      <div className="mb-4 flex flex-wrap gap-2">
        <Link
          href="/admin/audit"
          className={`rounded-full px-3 py-1 text-xs ${
            !entity
              ? "bg-brand text-white"
              : "border border-line bg-surface text-muted"
          }`}
        >
          All ({entries.length})
        </Link>
        {entities.map((e) => (
          <Link
            key={e.entity}
            href={`/admin/audit?entity=${e.entity}`}
            className={`rounded-full px-3 py-1 text-xs ${
              entity === e.entity
                ? "bg-brand text-white"
                : "border border-line bg-surface text-muted"
            }`}
          >
            {e.entity} ({e._count._all})
          </Link>
        ))}
      </div>

      {entries.length === 0 ? (
        <EmptyState>No audit events yet.</EmptyState>
      ) : (
        <Card>
          <ol className="relative space-y-3 border-l border-line pl-5">
            {entries.map((a) => (
              <li key={a.id} className="relative">
                <span className="absolute -left-[1.45rem] top-2 h-2 w-2 rounded-full bg-brand ring-4 ring-brand-tint" />
                <div className="flex items-center gap-2 text-xs text-muted">
                  <span>
                    {new Date(a.createdAt).toLocaleString("en-IN", {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                  </span>
                  <span>·</span>
                  <span>{a.user?.name ?? "system"}</span>
                </div>
                <div className="mt-0.5 flex items-center gap-2 text-sm">
                  <Badge color="blue">{a.entity}</Badge>
                  <span className="font-mono text-xs text-foreground">
                    {a.action}
                  </span>
                  {a.entityId && (
                    <span className="text-xs text-muted">
                      #{a.entityId.slice(0, 10)}
                    </span>
                  )}
                </div>
                {a.metadata && (
                  <pre className="mt-1 max-w-full overflow-x-auto rounded-md border border-line bg-background/40 px-2 py-1 text-[11px] text-muted">
                    {a.metadata}
                  </pre>
                )}
              </li>
            ))}
          </ol>
        </Card>
      )}
    </div>
  );
}
