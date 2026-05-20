import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/session";
import { BOOKING_LABEL } from "@/lib/ops";
import {
  PageHeader,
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

const SORT_MAP: Record<string, string> = {
  status: "status",
  departureDate: "departureDate",
  createdAt: "createdAt",
};

export default async function BookingsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requirePermission("operations.view");
  const sp = await searchParams;
  const query = parseTableQuery(sp, { sort: "createdAt", dir: "desc" });
  const sortField =
    query.sort && SORT_MAP[query.sort] ? SORT_MAP[query.sort] : "createdAt";

  const [total, bookings] = await Promise.all([
    prisma.booking.count(),
    prisma.booking.findMany({
      include: {
        lead: { select: { contactName: true, destinationInterest: true } },
        _count: { select: { tasks: true } },
      },
      orderBy: { [sortField]: query.dir },
      skip: (query.page - 1) * query.perPage,
      take: query.perPage,
    }),
  ]);

  return (
    <div>
      <PageHeader title="Bookings" subtitle="Confirmed trips in fulfilment" />
      {bookings.length === 0 ? (
        <EmptyState>
          No bookings yet. They are created when a client approves an
          itinerary.
        </EmptyState>
      ) : (
        <>
          <Table>
            <thead>
              <tr>
                <Th>Client</Th>
                <Th>Destination</Th>
                <SortableTh
                  field="departureDate"
                  label="Departure"
                  basePath="/bookings"
                  query={query}
                  searchParams={sp}
                />
                <Th>Tasks</Th>
                <SortableTh
                  field="status"
                  label="Status"
                  basePath="/bookings"
                  query={query}
                  searchParams={sp}
                />
              </tr>
            </thead>
            <tbody>
              {bookings.map((b) => (
                <tr key={b.id} className="hover:bg-zinc-50">
                  <Td>
                    <Link
                      href={`/bookings/${b.id}`}
                      className="font-medium text-brand hover:underline"
                    >
                      {b.lead?.contactName ?? "—"}
                    </Link>
                  </Td>
                  <Td>{b.lead?.destinationInterest ?? "—"}</Td>
                  <Td>
                    {b.departureDate
                      ? new Date(b.departureDate).toLocaleDateString("en-IN")
                      : "—"}
                  </Td>
                  <Td>{b._count.tasks}</Td>
                  <Td>
                    <Badge
                      color={
                        b.status === "trip_completed"
                          ? "green"
                          : b.status === "trip_active"
                            ? "blue"
                            : "amber"
                      }
                    >
                      {BOOKING_LABEL[b.status] ?? b.status}
                    </Badge>
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
          <TablePager
            basePath="/bookings"
            query={query}
            total={total}
            searchParams={sp}
          />
        </>
      )}
    </div>
  );
}
