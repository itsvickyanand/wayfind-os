import { prisma } from "@/lib/prisma";

// Auto-tier based on lifetime revenue. Tiers are advisory only — staff can
// still override on the client record.
export function tierFor(revenue: number, trips: number): string {
  if (revenue >= 2000000 || trips >= 8) return "platinum";
  if (revenue >= 800000 || trips >= 4) return "gold";
  if (revenue >= 300000 || trips >= 2) return "silver";
  return "standard";
}

// Recompute totals + tier on a client from their accepted quotations.
export async function recomputeClientLoyalty(clientId: string) {
  const client = await prisma.client.findUnique({
    where: { id: clientId },
    include: { bookings: { include: { lead: true } } },
  });
  if (!client) return;

  const bookingLeadIds = client.bookings.map((b) => b.leadId).filter(Boolean) as string[];
  const quotes = bookingLeadIds.length
    ? await prisma.quotation.findMany({
        where: {
          leadId: { in: bookingLeadIds },
          status: { in: ["accepted", "approved"] },
        },
      })
    : [];

  const totalRevenue = quotes.reduce((s, q) => s + q.total, 0);
  const tripCount = client.bookings.length;
  const loyaltyTier = tierFor(totalRevenue, tripCount);

  await prisma.client.update({
    where: { id: clientId },
    data: { totalRevenue, tripCount, loyaltyTier },
  });
}
