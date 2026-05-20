import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/session";
import { PageHeader } from "@/components/ui";
import { ItineraryNew } from "@/components/itinerary-new";
import { generateAiItinerary, createManualItinerary } from "../actions";

// Server Actions invoked from this page run under the page's route-segment
// budget. AI itinerary generation needs up to ~90s — give it headroom.
export const maxDuration = 120;

export default async function NewItineraryPage() {
  await requirePermission("itinerary.create");
  const [leads, destinations] = await Promise.all([
    prisma.lead.findMany({
      where: { stage: { notIn: ["lost", "cold", "trip_completed"] } },
      select: { id: true, contactName: true, destinationInterest: true },
      orderBy: { updatedAt: "desc" },
      take: 100,
    }),
    prisma.destination.findMany({
      where: { deletedAt: null },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
  ]);

  return (
    <div>
      <PageHeader
        title="New Itinerary"
        subtitle="Generate with AI or build from system masters"
      />
      <ItineraryNew
        leads={leads.map((l) => ({
          id: l.id,
          label: `${l.contactName}${
            l.destinationInterest ? ` — ${l.destinationInterest}` : ""
          }`,
        }))}
        destinations={destinations}
        aiAction={generateAiItinerary}
        manualAction={createManualItinerary}
      />
    </div>
  );
}
