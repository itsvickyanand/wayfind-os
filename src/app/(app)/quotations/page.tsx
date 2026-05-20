import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/session";
import { inr } from "@/lib/pricing";
import {
  PageHeader,
  Table,
  Th,
  Td,
  Badge,
  EmptyState,
} from "@/components/ui";

const color = (s: string) =>
  s === "accepted" || s === "approved"
    ? "green"
    : s.includes("pending")
      ? "amber"
      : s === "declined"
        ? "red"
        : "gray";

export default async function QuotationsPage() {
  await requirePermission("quotation.create");
  const quotes = await prisma.quotation.findMany({
    where: { status: { not: "internal_manual" } },
    include: { lead: { select: { contactName: true } } },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div>
      <PageHeader
        title="Quotations"
        subtitle="Commercial offers generated from itineraries"
      />
      {quotes.length === 0 ? (
        <EmptyState>No quotations yet.</EmptyState>
      ) : (
        <Table>
          <thead>
            <tr>
              <Th>Number</Th>
              <Th>Lead</Th>
              <Th>Total</Th>
              <Th>Validity</Th>
              <Th>Status</Th>
            </tr>
          </thead>
          <tbody>
            {quotes.map((q) => (
              <tr key={q.id} className="hover:bg-zinc-50">
                <Td>
                  <Link
                    href={`/quotations/${q.id}`}
                    className="font-medium text-brand hover:underline"
                  >
                    {q.number}
                  </Link>
                </Td>
                <Td>{q.lead.contactName}</Td>
                <Td>{inr(q.total)}</Td>
                <Td>
                  {q.validityDate
                    ? new Date(q.validityDate).toLocaleDateString("en-IN")
                    : "—"}
                </Td>
                <Td>
                  <Badge color={color(q.status)}>
                    {q.status.replace(/_/g, " ")}
                  </Badge>
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </div>
  );
}
