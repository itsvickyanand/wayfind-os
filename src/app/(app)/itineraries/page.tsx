import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/session";
import { inr } from "@/lib/pricing";
import {
  PageHeader,
  LinkButton,
  Table,
  Th,
  Td,
  Badge,
  EmptyState,
} from "@/components/ui";

const statusColor = (s: string) =>
  s === "approved" ? "green" : s === "sent" ? "blue" : "gray";

export default async function ItinerariesPage() {
  await requirePermission("itinerary.create");
  const items = await prisma.itinerary.findMany({
    include: { lead: { select: { contactName: true } } },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div>
      <PageHeader
        title="Itineraries"
        subtitle="AI-built and master-fed travel plans"
        action={<LinkButton href="/itineraries/new">+ New Itinerary</LinkButton>}
      />
      {items.length === 0 ? (
        <EmptyState>No itineraries yet.</EmptyState>
      ) : (
        <Table>
          <thead>
            <tr>
              <Th>Title</Th>
              <Th>Lead</Th>
              <Th>Version</Th>
              <Th>Price</Th>
              <Th>Status</Th>
            </tr>
          </thead>
          <tbody>
            {items.map((it) => (
              <tr key={it.id} className="hover:bg-zinc-50">
                <Td>
                  <Link
                    href={`/itineraries/${it.id}`}
                    className="font-medium text-brand hover:underline"
                  >
                    {it.title ?? "Untitled"}
                  </Link>
                </Td>
                <Td>{it.lead.contactName}</Td>
                <Td>v{it.version}</Td>
                <Td>{inr(it.totalPrice)}</Td>
                <Td>
                  <Badge color={statusColor(it.status)}>{it.status}</Badge>
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </div>
  );
}
