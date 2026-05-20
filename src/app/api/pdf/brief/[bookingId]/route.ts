import { NextResponse } from "next/server";
import {
  Document,
  Page,
  View,
  Text,
  StyleSheet,
  renderToBuffer,
} from "@react-pdf/renderer";
import React from "react";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/session";

export const runtime = "nodejs";

const BRAND = "#c8102e";
const INK = "#1a1714";
const MUTED = "#6b6258";
const LINE = "#e9e2d7";

const NOTES: Record<
  string,
  {
    weather: string;
    currency: string;
    voltage: string;
    language: string;
    timezone: string;
    emergency: string;
    customs: string;
  }
> = {
  Bali: {
    weather:
      "Tropical year-round, 25-32 C. May-Sep is dry season; Dec-Feb sees afternoon showers.",
    currency: "Indonesian Rupiah (IDR). ATMs widely available; INR not accepted.",
    voltage: "230 V, Type C/F European plugs.",
    language: "Bahasa Indonesia + Balinese. English widely spoken in hospitality.",
    timezone: "GMT+8 (WITA). 2h 30m ahead of IST.",
    emergency: "112 (national). Tourist police +62 361 224 111.",
    customs:
      "Modest dress at temples - sarong required at most sites (provided). Photography discouraged during ceremonies.",
  },
  Andaman: {
    weather:
      "27-32 C. Dry season Oct-May; monsoon Jun-Sep limits boat movement and dive visibility.",
    currency: "Indian Rupee (INR). ATMs limited outside Port Blair - carry cash.",
    voltage: "230 V, Type C/D/M plugs (standard Indian).",
    language: "Hindi, English. Local Bengali / Tamil dialects in some islands.",
    timezone: "GMT+5:30 (IST). Same as mainland India.",
    emergency: "112 (national). Indian Coast Guard +91 1554 for sea emergencies.",
    customs:
      "Photography of indigenous communities prohibited. Some islands closed to non-residents - your curator manages permits.",
  },
};

const s = StyleSheet.create({
  page: { padding: 36, fontSize: 10, color: INK, fontFamily: "Helvetica" },
  bar: {
    borderBottomWidth: 3,
    borderBottomColor: BRAND,
    paddingBottom: 10,
    marginBottom: 16,
  },
  brand: { fontSize: 18, color: BRAND, fontWeight: 700 },
  sub: { fontSize: 8, color: MUTED, marginTop: 2 },
  hero: {
    backgroundColor: INK,
    color: "white",
    padding: 16,
    borderRadius: 6,
    marginBottom: 14,
  },
  heroEyebrow: {
    fontSize: 8,
    color: "rgba(255,255,255,0.65)",
    letterSpacing: 2,
    textTransform: "uppercase",
  },
  heroHeadline: {
    fontSize: 20,
    color: "white",
    marginTop: 4,
  },
  heroSub: { fontSize: 9, color: "rgba(255,255,255,0.70)", marginTop: 4 },
  section: { marginTop: 10, marginBottom: 4 },
  sectionTitle: {
    fontSize: 9,
    color: MUTED,
    letterSpacing: 2,
    textTransform: "uppercase",
    marginBottom: 6,
  },
  card: {
    borderWidth: 1,
    borderColor: LINE,
    borderRadius: 4,
    padding: 8,
    marginBottom: 6,
  },
  row: { flexDirection: "row", justifyContent: "space-between" },
  muted: { color: MUTED },
  footer: {
    position: "absolute",
    bottom: 24,
    left: 36,
    right: 36,
    fontSize: 8,
    color: MUTED,
    borderTopWidth: 1,
    borderTopColor: LINE,
    paddingTop: 6,
  },
});

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ bookingId: string }> },
) {
  const user = await getSessionUser();
  if (!user) return new NextResponse("Unauthorized", { status: 401 });
  const { bookingId } = await ctx.params;

  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: {
      lead: {
        include: {
          travellers: true,
          itineraries: {
            orderBy: { createdAt: "desc" },
            take: 1,
            include: { days: { orderBy: { dayNumber: "asc" } } },
          },
          owner: { select: { name: true, email: true, phone: true } },
        },
      },
      supplierBookings: { orderBy: { fromDate: "asc" } },
    },
  });
  if (!booking || !booking.lead)
    return new NextResponse("Not found", { status: 404 });

  const dep = booking.departureDate;
  const ret = booking.returnDate;
  const daysOut = dep
    ? Math.ceil((dep.getTime() - Date.now()) / 86400000)
    : null;
  const headline =
    daysOut === null
      ? "Departure brief"
      : daysOut < 0
        ? `On the road - ${Math.abs(daysOut)} day${Math.abs(daysOut) === 1 ? "" : "s"} in`
        : daysOut === 0
          ? "Bon voyage. Today is the day."
          : daysOut === 1
            ? "Tomorrow. One last sleep."
            : `${daysOut} days to go.`;

  // Destinations involved.
  const itinerary = booking.lead.itineraries[0] ?? null;
  const destIds = new Set(
    (itinerary?.days.map((d) => d.destinationId).filter(Boolean) ??
      []) as string[],
  );
  const destinations = await prisma.destination.findMany({
    where: { id: { in: [...destIds] } },
    select: { name: true },
  });

  const hotels = booking.supplierBookings.filter((x) => x.service === "hotel");
  const transfers = booking.supplierBookings.filter(
    (x) => x.service === "transport",
  );
  const curator = booking.lead.owner;

  const doc = React.createElement(
    Document,
    null,
    React.createElement(
      Page,
      { size: "A4", style: s.page },
      // header
      React.createElement(
        View,
        { style: s.bar },
        React.createElement(Text, { style: s.brand }, "Red Letter Holidays"),
        React.createElement(
          Text,
          { style: s.sub },
          "Departure brief - private and confidential",
        ),
      ),
      // hero
      React.createElement(
        View,
        { style: s.hero },
        React.createElement(
          Text,
          { style: s.heroEyebrow },
          `Departure brief - ${booking.lead.contactName}`,
        ),
        React.createElement(Text, { style: s.heroHeadline }, headline),
        React.createElement(
          Text,
          { style: s.heroSub },
          `Departure ${dep ? dep.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" }) : "TBC"}${ret ? ` - return ${ret.toLocaleDateString("en-IN", { day: "numeric", month: "long" })}` : ""}`,
        ),
      ),
      // travellers
      React.createElement(
        View,
        { style: s.section },
        React.createElement(Text, { style: s.sectionTitle }, "Who is travelling"),
        ...booking.lead.travellers.map((t) =>
          React.createElement(
            View,
            { key: t.id, style: s.card },
            React.createElement(
              Text,
              null,
              `${t.firstName} ${t.lastName} (${t.type})`,
            ),
            React.createElement(
              Text,
              { style: s.muted },
              `Passport ${t.passportNumber ?? "-"}${t.passportExpiry ? ` - exp ${t.passportExpiry.toLocaleDateString("en-IN", { month: "short", year: "numeric" })}` : ""}`,
            ),
            t.dietary
              ? React.createElement(
                  Text,
                  { style: s.muted },
                  `Dietary: ${t.dietary}`,
                )
              : null,
            t.allergies
              ? React.createElement(
                  Text,
                  { style: s.muted },
                  `Allergies: ${t.allergies}`,
                )
              : null,
          ),
        ),
      ),
      // confirmations
      hotels.length || transfers.length
        ? React.createElement(
            View,
            { style: s.section },
            React.createElement(
              Text,
              { style: s.sectionTitle },
              "Your confirmations",
            ),
            ...[...hotels, ...transfers].map((c) =>
              React.createElement(
                View,
                { key: c.id, style: s.card },
                React.createElement(
                  Text,
                  null,
                  `${c.service.toUpperCase()} - ${c.supplierName}`,
                ),
                React.createElement(
                  Text,
                  { style: s.muted },
                  `Confirmation ${c.confirmationNumber ?? "-"}${c.fromDate ? ` - ${c.fromDate.toLocaleDateString("en-IN")}${c.toDate ? ` to ${c.toDate.toLocaleDateString("en-IN")}` : ""}` : ""}`,
                ),
                c.contactPerson || c.contactPhone
                  ? React.createElement(
                      Text,
                      { style: s.muted },
                      `${c.contactPerson ?? ""}${c.contactPhone ? ` - ${c.contactPhone}` : ""}`,
                    )
                  : null,
              ),
            ),
          )
        : null,
      // destination notes
      React.createElement(
        View,
        { style: s.section },
        React.createElement(Text, { style: s.sectionTitle }, "Good to know"),
        ...destinations.flatMap((d) => {
          const n = NOTES[d.name];
          if (!n) return [];
          return [
            React.createElement(
              View,
              { key: d.name, style: s.card },
              React.createElement(Text, null, d.name),
              React.createElement(
                Text,
                { style: s.muted },
                `Weather: ${n.weather}`,
              ),
              React.createElement(
                Text,
                { style: s.muted },
                `Currency: ${n.currency}`,
              ),
              React.createElement(
                Text,
                { style: s.muted },
                `Power: ${n.voltage}`,
              ),
              React.createElement(
                Text,
                { style: s.muted },
                `Timezone: ${n.timezone}`,
              ),
              React.createElement(
                Text,
                { style: s.muted },
                `Emergency: ${n.emergency}`,
              ),
              React.createElement(
                Text,
                { style: s.muted },
                `Customs: ${n.customs}`,
              ),
            ),
          ];
        }),
      ),
      // SOS
      React.createElement(
        View,
        { style: s.section },
        React.createElement(
          Text,
          { style: s.sectionTitle },
          "24x7 on-the-ground support",
        ),
        React.createElement(
          View,
          { style: s.card },
          React.createElement(
            Text,
            null,
            `${curator?.name ?? "Red Letter concierge"}`,
          ),
          curator?.phone
            ? React.createElement(
                Text,
                { style: s.muted },
                `Phone: ${curator.phone}`,
              )
            : null,
          curator?.email
            ? React.createElement(
                Text,
                { style: s.muted },
                `Email: ${curator.email}`,
              )
            : null,
        ),
      ),
      React.createElement(
        Text,
        { style: s.footer, fixed: true },
        `Red Letter Holidays Pvt. Ltd. - prepared for ${booking.lead.contactName}`,
      ),
    ),
  );

  const buf = await renderToBuffer(doc);
  return new NextResponse(new Uint8Array(buf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="departure-brief-${booking.lead.contactName.replace(/\s+/g, "-")}.pdf"`,
    },
  });
}
