import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { inr } from "@/lib/pricing";
import { PrintButton } from "@/components/print-button";

type DayItems = {
  morning?: string;
  afternoon?: string;
  evening?: string;
  meals?: string;
  hotelName?: string;
  destinationName?: string;
};

export default async function ItineraryPrint({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  await requireUser();

  const it = await prisma.itinerary.findUnique({
    where: { id },
    include: { lead: true, days: { orderBy: { dayNumber: "asc" } } },
  });
  if (!it) notFound();

  return (
    <div className="mx-auto max-w-3xl bg-white p-10 text-zinc-800">
      <div className="mb-6 flex items-start justify-between border-b-4 border-[#c8102e] pb-4">
        <div>
          <div className="text-3xl font-bold text-[#c8102e]">
            Red Letter Holidays
          </div>
          <div className="text-sm text-zinc-500">
            Bespoke Journeys · Gurugram, India
          </div>
        </div>
        <PrintButton />
      </div>

      <h1 className="text-2xl font-semibold">{it.title}</h1>
      <p className="mt-1 text-sm text-zinc-500">
        Prepared for {it.lead.contactName} · {it.lead.paxAdults} Adults
        {it.lead.paxChildren ? `, ${it.lead.paxChildren} Children` : ""} ·
        Version {it.version}
      </p>

      <div className="my-6 rounded-lg bg-zinc-50 p-4 text-right">
        <div className="text-xs uppercase text-zinc-500">
          Estimated Package Price
        </div>
        <div className="text-3xl font-bold text-[#c8102e]">
          {inr(it.totalPrice)}
        </div>
      </div>

      {it.days.map((d) => {
        let items: DayItems = {};
        try {
          items = d.items ? JSON.parse(d.items) : {};
        } catch {}
        return (
          <div
            key={d.id}
            className="mb-5 break-inside-avoid border-l-4 border-[#c8102e] pl-4"
          >
            <div className="text-lg font-semibold">
              Day {d.dayNumber}
              {items.destinationName ? ` — ${items.destinationName}` : ""}
            </div>
            {items.hotelName && (
              <div className="text-sm text-zinc-500">
                Stay: {items.hotelName}
              </div>
            )}
            <dl className="mt-2 space-y-1 text-sm">
              {items.morning && (
                <div>
                  <span className="font-medium">Morning:</span>{" "}
                  {items.morning}
                </div>
              )}
              {items.afternoon && (
                <div>
                  <span className="font-medium">Afternoon:</span>{" "}
                  {items.afternoon}
                </div>
              )}
              {items.evening && (
                <div>
                  <span className="font-medium">Evening:</span>{" "}
                  {items.evening}
                </div>
              )}
              {items.meals && (
                <div className="text-zinc-500">Meals: {items.meals}</div>
              )}
              {d.notes && (
                <div className="text-zinc-500">Note: {d.notes}</div>
              )}
            </dl>
          </div>
        );
      })}

      <div className="mt-8 border-t pt-4 text-xs text-zinc-400">
        This itinerary is indicative and subject to availability at the time of
        booking. © Red Letter Holidays Pvt. Ltd.
      </div>
    </div>
  );
}
