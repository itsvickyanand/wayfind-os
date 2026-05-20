import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/session";
import {
  PageHeader,
  Table,
  Th,
  Td,
  Badge,
  EmptyState,
} from "@/components/ui";

export default async function ClientsPage() {
  await requirePermission("crm.clients.view");
  const clients = await prisma.client.findMany({
    include: { _count: { select: { leads: true } } },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div>
      <PageHeader
        title="Clients"
        subtitle="Converted leads with trip history"
      />
      {clients.length === 0 ? (
        <EmptyState>No clients yet. Convert a lead to create one.</EmptyState>
      ) : (
        <Table>
          <thead>
            <tr>
              <Th>Name</Th>
              <Th>Contact</Th>
              <Th>City</Th>
              <Th>Leads</Th>
              <Th>Loyalty</Th>
            </tr>
          </thead>
          <tbody>
            {clients.map((c) => (
              <tr key={c.id} className="hover:bg-zinc-50">
                <Td>
                  <Link
                    href={`/crm/clients/${c.id}`}
                    className="font-medium text-brand hover:underline"
                  >
                    {c.name}
                  </Link>
                </Td>
                <Td>{c.email ?? c.phone ?? "—"}</Td>
                <Td>{c.city ?? "—"}</Td>
                <Td>{c._count.leads}</Td>
                <Td>
                  <Badge color="blue">{c.loyaltyTier}</Badge>
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </div>
  );
}
