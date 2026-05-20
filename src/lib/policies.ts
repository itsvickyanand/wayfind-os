import { prisma } from "@/lib/prisma";

// T&Cs sourced verbatim from the WayFind Trips reference PDF
// (Mr. Ayaz's Andaman 2N/3D itinerary, May 2026). Each section is editable
// from /admin/terms once seeded.
export const DEFAULT_POLICIES: Array<{
  key: string;
  title: string;
  body: string;
  sortOrder: number;
}> = [
  {
    key: "amendment",
    title: "Amendment Transfers and Cancellation by You",
    sortOrder: 10,
    body: `If after our booking confirmation has been issued, you wish to change your travel arrangements in any way, we will do our best to assist you in amending your arrangements after booking, but we cannot guarantee that this will always be possible.

Any request for changes must be in writing from the person who made the booking. You may be asked to pay an administration charge of INR 1500 + GST in addition to the costs we incur in making those amendments. If we are unable to make the amendments and you decide to cancel, we may require you to pay us cancellation charges as mentioned below.`,
  },
  {
    key: "transfer",
    title: "Transfers",
    sortOrder: 20,
    body: `You may transfer your booking to another person who satisfies all the conditions applicable to your travel contract. We must receive at least 10 days' written notice from you in order to make such a transfer.

Any additional fees, charges or other costs incurred as a result of transferring your booking will be passed on to you with these costs being advised to you before we effect any transfer. We will also charge an amendment fee of INR 1000 + GST for any transfer. You and the person to whom you transfer your booking shall be jointly liable to us for the payment of the balance due and for any such additional fees, charges or other costs.`,
  },
  {
    key: "cancellation",
    title: "Cancellations",
    sortOrder: 30,
    body: `You, or any member of your party, may cancel your travel arrangements at any time before the start of the package. The cancellation will take effect from the date that we receive written notification of cancellation from you. Cancellations may incur cancellation charges depending on how much notice you give us prior to the departure date.

Tenure (If cancelled from) & Amount to be charged:
1. 0 days to 15 days before the arrival — 100% of the Package amount
2. 15 days to 30 days before the arrival date — 50% of the Package amount
3. 30 days or more before the arrival date — 25% of the Package amount

Important: No refund for cancellation received on bookings from 15th Dec to 15th Jan. No refunds for unused nights or early departure. The above may vary based on any specific cancellation charges as charged by the third-party service provider. Cancellation charges are likely to increase the closer to departure date that the cancellation is made and may well be up to 100% of the total price of your booking and you should contact us as soon as possible.

Cancellation charges for your trip can be confirmed to you on request at any time including before booking. Please ask for confirmation of the amount of any cancellation charge before cancellation.`,
  },
  {
    key: "hotel_policy",
    title: "Hotel Check-in and Check-out Policy",
    sortOrder: 40,
    body: `1. Check-in: 12:00 PM | Check-out: 8:30 - 9:00 AM (Port Blair, Havelock, Neil Island).
2. Stay beyond check-out time is at the hotel's discretion.
3. In Havelock, if there's a gap between check-out and ferry timing, guests can leave luggage at the hotel and explore optional activities.
4. Early check-in / late check-out: Subject to availability, payment to be settled directly with the hotel.`,
  },
  {
    key: "breakfast",
    title: "Breakfast Policy",
    sortOrder: 50,
    body: `1. Standard Breakfast Hours: 7:15 AM to 10:00 AM at restaurants across the Andamans.
2. Packed Breakfast: Provided if guests leave the hotel early in the morning.
3. Meals: Number of meals corresponds to the number of nights booked.
4. Arrival Day: No breakfast provided on the day of arrival.
5. First Day Breakfast: Served on the morning of the next day.`,
  },
  {
    key: "hotel_itinerary",
    title: "Hotel and Itinerary Policy",
    sortOrder: 60,
    body: `1. Hotel Confirmation: Once confirmed, hotels cannot be changed.
2. Pre-Booking Check: Guests are advised to check reviews, pictures, and hotel websites before confirming, and request any changes at the time of booking.
3. Itinerary: The itinerary is fixed and cannot be modified.
4. Hotel Availability: Suggested hotels are subject to availability. If unavailable, a similar category hotel will be provided.`,
  },
  {
    key: "guest_child",
    title: "Guest and Child Policy",
    sortOrder: 70,
    body: `1. Adults: A maximum of 3 adults per room. The third occupant will be provided with a mattress / rollaway bed.
2. Children (0-5 yrs): Generally considered complimentary.
3. Children (5-12 yrs): Charged based on child with or without extra mattress.
4. Children (12+ yrs): Considered as adults.`,
  },
  {
    key: "liability",
    title: "Itinerary and Liability Policy",
    sortOrder: 80,
    body: `Itinerary Adjustments: ${"{{BRAND_LEGAL}}"} reserves the right to re-arrange the itinerary to accommodate hotel availability, without changing the total number of nights in each destination or compromising services.

Force Majeure and Unforeseen Events:

Changes may occur due to factors such as force majeure events, strikes, fairs, festivals, weather conditions, traffic issues, overbooking of hotels/flights, flight cancellations, place closures, or entry restrictions.

Liability: While we will make efforts to arrange suitable alternatives, we will not be held liable for any refunds or compensation claims arising from such circumstances.`,
  },
];

export async function seedDefaultPolicies() {
  for (const p of DEFAULT_POLICIES) {
    await prisma.policyDocument.upsert({
      where: { key: p.key },
      update: {}, // never overwrite admin edits
      create: { ...p, isActive: true },
    });
  }
}

export async function getPolicies(): Promise<
  Array<{ key: string; title: string; body: string; sortOrder: number }>
> {
  const rows = await prisma.policyDocument.findMany({
    where: { isActive: true },
    orderBy: { sortOrder: "asc" },
  });
  return rows.map((r) => ({
    key: r.key,
    title: r.title,
    body: r.body,
    sortOrder: r.sortOrder,
  }));
}

export function renderPolicyBody(body: string, vars: Record<string, string>) {
  return body.replace(/\{\{(\w+)\}\}/g, (_, k) => vars[k] ?? `{{${k}}}`);
}

// Editable inclusions / exclusions defaults, also verbatim from the WayFind PDF.
export const INCLUSIONS_KEY = "trip_inclusions_default";
export const EXCLUSIONS_KEY = "trip_exclusions_default";

export const DEFAULT_INCLUSIONS = [
  {
    title: "Ground Support",
    body: "Assistance at the airport at the time of arrival and departure along with hotel transfer and local sightseeing.",
  },
  {
    title: "Logistics",
    body: "Air-conditioned Sedan or MUV vehicle for all local transfers within Port Blair and Havelock as per the itinerary (non-disposable, non-sharing basis).",
  },
  {
    title: "Entry Fees",
    body: "All entry tickets to the places of interest mentioned in the itinerary, as well as parking charges, are included along with Light & Sound Show at Cellular Jail.",
  },
  {
    title: "Accommodations",
    body: "Accommodation in rooms as per the itinerary.",
  },
  {
    title: "Meal Plan",
    body: "Enjoy complimentary breakfast at all the places of stay, except on the day of arrival.",
  },
  {
    title: "Sightseeings",
    body: "All transfers for full-day tours on point to point basis, including airport pickup and drop-off as per the itinerary (non-disposable).",
  },
  {
    title: "Customer Support",
    body: "A travel coordinator at all islands for seamless travel assistance.",
  },
  {
    title: "Ferry",
    body: "All sectors are covered by Private Luxury Cruises (Makruzz / ITT Majestic / Green Ocean / Nautika) for transfers.",
  },
  {
    title: "Child Policy",
    body: "Children above 5 years of age will be treated as adults for the package.",
  },
];

export const DEFAULT_EXCLUSIONS = [
  {
    title: "Special Services",
    body: "Dedicated travel expert to accompany / travel with guest from airport pickup to airport drop. Applicable only for differently-abled persons or group of senior citizens.",
  },
  {
    title: "Flights",
    body: "Domestic and International airfare.",
  },
  {
    title: "Upgrade",
    body: "Class of travel up-gradation in Cruises / Ferries.",
  },
  {
    title: "Vehicle Disposal",
    body: "Vehicle is not included on leisure days. Any sightseeing or travel requested on such days will be chargeable separately.",
  },
  {
    title: "Anything not mentioned in the inclusions is excluded.",
    body: "",
  },
];

// Reviews seeded from the WayFind PDF testimonials page so the closing-page
// has something to show out of the box.
export const DEFAULT_TESTIMONIALS = [
  {
    clientName: "Akshay Patial",
    body: "A great travel advisor with extensive experience can make all the difference when planning a memorable island getaway.",
    rating: 5,
    source: "tripadvisor",
  },
  {
    clientName: "Renuka Lahari",
    body: "Had a wonderful experience travelling and exploring Andaman islands through WayFind Trips. Thank you.",
    rating: 5,
    source: "google",
  },
  {
    clientName: "Swastik Acharya",
    body: "We had booked our Bali trip with WayFind Trips and the entire trip was smooth and fun. The hotels were splendid.",
    rating: 5,
    source: "tripadvisor",
  },
  {
    clientName: "Supriyo Sarkar",
    body: "I had planned an Andaman trip with these guys for April 2025. They organised it beautifully.",
    rating: 5,
    source: "google",
  },
  {
    clientName: "Poojan Modi",
    body: "Whole WayFind trip made our Malaysia trip so memorable and easy. I suggest everyone to contact them — you can trust blindly their service.",
    rating: 5,
    source: "google",
  },
];

export async function seedDefaultTestimonials() {
  const existing = await prisma.testimonial.count();
  if (existing > 0) return;
  for (let i = 0; i < DEFAULT_TESTIMONIALS.length; i++) {
    const t = DEFAULT_TESTIMONIALS[i];
    await prisma.testimonial.create({
      data: { ...t, sortOrder: i * 10, isActive: true },
    });
  }
}
