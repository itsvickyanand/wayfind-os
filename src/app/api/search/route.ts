import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/session";

export async function GET(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return new NextResponse("Unauthorized", { status: 401 });

  const q = (req.nextUrl.searchParams.get("q") ?? "").trim();
  if (q.length < 2) return NextResponse.json({ results: [] });

  const [leads, clients, itineraries, quotations, invoices, destinations] =
    await Promise.all([
      prisma.lead.findMany({
        where: {
          OR: [
            { contactName: { contains: q } },
            { email: { contains: q } },
            { phone: { contains: q } },
            { destinationInterest: { contains: q } },
          ],
        },
        select: { id: true, contactName: true, destinationInterest: true, stage: true },
        take: 5,
      }),
      prisma.client.findMany({
        where: { OR: [{ name: { contains: q } }, { email: { contains: q } }] },
        select: { id: true, name: true, email: true },
        take: 5,
      }),
      prisma.itinerary.findMany({
        where: { title: { contains: q } },
        select: { id: true, title: true, version: true },
        take: 5,
      }),
      prisma.quotation.findMany({
        where: { number: { contains: q } },
        select: { id: true, number: true, total: true, status: true },
        take: 5,
      }),
      prisma.invoice.findMany({
        where: { number: { contains: q } },
        select: { id: true, number: true, amount: true, status: true },
        take: 5,
      }),
      prisma.destination.findMany({
        where: { name: { contains: q }, deletedAt: null },
        select: { id: true, name: true, country: true },
        take: 5,
      }),
    ]);

  const results = [
    ...leads.map((l) => ({
      kind: "lead",
      id: l.id,
      title: l.contactName,
      subtitle: l.destinationInterest ?? l.stage,
      href: `/crm/leads/${l.id}`,
    })),
    ...clients.map((c) => ({
      kind: "client",
      id: c.id,
      title: c.name,
      subtitle: c.email ?? "",
      href: `/crm/clients/${c.id}`,
    })),
    ...itineraries.map((i) => ({
      kind: "itinerary",
      id: i.id,
      title: i.title ?? "Itinerary",
      subtitle: `Version ${i.version}`,
      href: `/itineraries/${i.id}`,
    })),
    ...quotations.map((q2) => ({
      kind: "quotation",
      id: q2.id,
      title: q2.number,
      subtitle: q2.status,
      href: `/quotations/${q2.id}`,
    })),
    ...invoices.map((iv) => ({
      kind: "invoice",
      id: iv.id,
      title: iv.number,
      subtitle: iv.status,
      href: `/invoices/${iv.id}`,
    })),
    ...destinations.map((d) => ({
      kind: "destination",
      id: d.id,
      title: d.name,
      subtitle: d.country,
      href: `/masters/destinations`,
    })),
  ];

  return NextResponse.json({ results });
}
