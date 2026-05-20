import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/session";
import { hasPermission } from "@/lib/rbac";
import { LEAD_STAGES, STAGE_LABEL, stageColor } from "@/lib/crm";
import {
  PageHeader,
  LinkButton,
  Table,
  Th,
  Td,
  Badge,
  EmptyState,
} from "@/components/ui";
import {
  parseTableQuery,
  SortableTh,
  TablePager,
} from "@/components/table-controls";
import { importLeadsCsv } from "./actions";

const SORT_MAP: Record<string, string> = {
  contactName: "contactName",
  destinationInterest: "destinationInterest",
  source: "source",
  stage: "stage",
  updatedAt: "updatedAt",
};

export default async function LeadsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requirePermission("crm.leads.view_own");
  const sp = await searchParams;
  const stage = typeof sp.stage === "string" ? sp.stage : undefined;
  const viewAll = hasPermission(user.permissions, "crm.leads.view_all");

  const query = parseTableQuery(sp, { sort: "updatedAt", dir: "desc" });

  const where: Record<string, unknown> = {};
  if (!viewAll) where.ownerId = user.id;
  if (stage) where.stage = stage;

  const sortField = query.sort && SORT_MAP[query.sort] ? SORT_MAP[query.sort] : "updatedAt";

  const [total, leads] = await Promise.all([
    prisma.lead.count({ where }),
    prisma.lead.findMany({
      where,
      include: { owner: { select: { name: true } } },
      orderBy: { [sortField]: query.dir },
      skip: (query.page - 1) * query.perPage,
      take: query.perPage,
    }),
  ]);

  return (
    <div>
      <PageHeader
        title="Leads"
        subtitle={
          viewAll ? "All leads across the team" : "Leads assigned to you"
        }
        action={
          <div className="flex items-center gap-2">
            <form
              action={importLeadsCsv}
              className="hidden items-center gap-2 rounded-lg border border-line bg-surface px-3 py-1.5 text-xs sm:flex"
            >
              <span className="text-muted">Import CSV:</span>
              <input
                type="file"
                name="file"
                accept=".csv,text/csv"
                required
                className="text-xs"
              />
              <button className="rounded-md bg-foreground px-2 py-1 text-white">
                Upload
              </button>
            </form>
            <LinkButton href="/crm/leads/new">+ New Lead</LinkButton>
          </div>
        }
      />

      <div className="mb-4 flex flex-wrap gap-2">
        <Link
          href="/crm/leads"
          className={`rounded-full px-3 py-1 text-xs ${
            !stage
              ? "bg-brand text-white"
              : "border border-line bg-surface text-muted"
          }`}
        >
          All
        </Link>
        {LEAD_STAGES.map((s) => (
          <Link
            key={s}
            href={`/crm/leads?stage=${s}`}
            className={`rounded-full px-3 py-1 text-xs ${
              stage === s
                ? "bg-brand text-white"
                : "border border-line bg-surface text-muted"
            }`}
          >
            {STAGE_LABEL[s]}
          </Link>
        ))}
      </div>

      {leads.length === 0 ? (
        <EmptyState>No leads found.</EmptyState>
      ) : (
        <>
          <Table>
            <thead>
              <tr>
                <SortableTh
                  field="contactName"
                  label="Contact"
                  basePath="/crm/leads"
                  query={query}
                  searchParams={sp}
                />
                <SortableTh
                  field="destinationInterest"
                  label="Destination"
                  basePath="/crm/leads"
                  query={query}
                  searchParams={sp}
                />
                <Th>Pax</Th>
                <SortableTh
                  field="source"
                  label="Source"
                  basePath="/crm/leads"
                  query={query}
                  searchParams={sp}
                />
                <Th>Owner</Th>
                <SortableTh
                  field="stage"
                  label="Stage"
                  basePath="/crm/leads"
                  query={query}
                  searchParams={sp}
                />
              </tr>
            </thead>
            <tbody>
              {leads.map((l) => (
                <tr key={l.id} className="hover:bg-zinc-50">
                  <Td>
                    <Link
                      href={`/crm/leads/${l.id}`}
                      className="font-medium text-brand hover:underline"
                    >
                      {l.contactName}
                    </Link>
                    <div className="text-xs text-muted">
                      {l.email ?? l.phone ?? "—"}
                    </div>
                  </Td>
                  <Td>{l.destinationInterest ?? "—"}</Td>
                  <Td>
                    {l.paxAdults}A
                    {l.paxChildren ? ` ${l.paxChildren}C` : ""}
                    {l.paxInfants ? ` ${l.paxInfants}I` : ""}
                  </Td>
                  <Td>{l.source}</Td>
                  <Td>{l.owner?.name ?? "Unassigned"}</Td>
                  <Td>
                    <Badge color={stageColor(l.stage)}>
                      {STAGE_LABEL[l.stage] ?? l.stage}
                    </Badge>
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
          <TablePager
            basePath="/crm/leads"
            query={query}
            total={total}
            searchParams={sp}
          />
        </>
      )}
    </div>
  );
}
