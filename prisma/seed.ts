import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { SYSTEM_ROLES } from "../src/lib/rbac";

const prisma = new PrismaClient();

async function main() {
  // --- Roles ---------------------------------------------------------------
  const roleByName: Record<string, string> = {};
  for (const [name, def] of Object.entries(SYSTEM_ROLES)) {
    const role = await prisma.role.upsert({
      where: { name },
      update: {
        description: def.description,
        permissions: JSON.stringify(def.permissions),
        isSystem: true,
      },
      create: {
        name,
        description: def.description,
        permissions: JSON.stringify(def.permissions),
        isSystem: true,
      },
    });
    roleByName[name] = role.id;
  }

  // --- Users ---------------------------------------------------------------
  const pwd = await bcrypt.hash("password123", 10);
  const users: { name: string; email: string; role: string }[] = [
    { name: "Raghav Mehta", email: "admin@redletter.test", role: "Super Admin" },
    { name: "Priya Nair", email: "ops@redletter.test", role: "Admin" },
    { name: "Arjun Sethi", email: "sales@redletter.test", role: "Sales Executive" },
    { name: "Neha Kapoor", email: "salesmgr@redletter.test", role: "Sales Manager" },
    { name: "Vikram Rao", email: "opsexec@redletter.test", role: "Operations Executive" },
    { name: "Anita Desai", email: "finance@redletter.test", role: "Finance Executive" },
  ];
  const userByEmail: Record<string, string> = {};
  for (const u of users) {
    const user = await prisma.user.upsert({
      where: { email: u.email },
      update: { name: u.name },
      create: { name: u.name, email: u.email, passwordHash: pwd },
    });
    userByEmail[u.email] = user.id;
    await prisma.userRole.upsert({
      where: { userId_roleId: { userId: user.id, roleId: roleByName[u.role] } },
      update: {},
      create: { userId: user.id, roleId: roleByName[u.role] },
    });
  }

  // --- Destinations + nested masters --------------------------------------
  const destSeed = [
    { name: "Kashmir", country: "India", region: "North", type: "domestic", bestSeason: "Apr-Oct" },
    { name: "Goa", country: "India", region: "West", type: "domestic", bestSeason: "Nov-Feb" },
    { name: "Kerala", country: "India", region: "South", type: "domestic", bestSeason: "Sep-Mar" },
    { name: "Maldives", country: "Maldives", region: "Indian Ocean", type: "international", visaRequired: false, bestSeason: "Nov-Apr" },
    { name: "Switzerland", country: "Switzerland", region: "Europe", type: "international", visaRequired: true, bestSeason: "Jun-Sep" },
    { name: "Paris", country: "France", region: "Europe", type: "international", visaRequired: true, bestSeason: "Apr-Oct" },
  ];

  for (const d of destSeed) {
    const existing = await prisma.destination.findFirst({ where: { name: d.name } });
    const dest =
      existing ??
      (await prisma.destination.create({
        data: {
          name: d.name,
          country: d.country,
          region: d.region,
          type: d.type,
          visaRequired: d.visaRequired ?? false,
          bestSeason: d.bestSeason,
          description: `Curated ${d.name} experiences by Red Letter Holidays.`,
        },
      }));

    const hotelCount = await prisma.hotel.count({ where: { destinationId: dest.id } });
    if (hotelCount === 0) {
      await prisma.hotel.createMany({
        data: [
          {
            name: `${d.name} Grand Resort`,
            destinationId: dest.id,
            starRating: 5,
            rackRate: 18000,
            contractedRate: 13500,
            roomTypes: JSON.stringify(["Deluxe", "Suite"]),
            mealPlanOptions: "Breakfast, Half-board",
          },
          {
            name: `${d.name} Boutique Stay`,
            destinationId: dest.id,
            starRating: 4,
            rackRate: 9000,
            contractedRate: 6800,
            roomTypes: JSON.stringify(["Standard", "Deluxe"]),
            mealPlanOptions: "Breakfast",
          },
        ],
      });
    }

    const actCount = await prisma.activity.count({ where: { destinationId: dest.id } });
    if (actCount === 0) {
      await prisma.activity.createMany({
        data: [
          { name: `${d.name} City Tour`, destinationId: dest.id, category: "cultural", duration: "Half day", priceAdult: 2500, priceChild: 1500 },
          { name: `${d.name} Adventure Day`, destinationId: dest.id, category: "adventure", duration: "Full day", priceAdult: 4500, priceChild: 3000 },
        ],
      });
    }
  }

  // --- Pricing rules / visa / mealplans -----------------------------------
  if ((await prisma.markupRule.count()) === 0) {
    await prisma.markupRule.createMany({
      data: [
        { name: "Domestic Standard", category: "domestic", markupPercent: 15, gstRate: 5 },
        { name: "International Standard", category: "international", markupPercent: 20, gstRate: 5 },
      ],
    });
  }
  if ((await prisma.mealPlan.count()) === 0) {
    await prisma.mealPlan.createMany({
      data: [
        { type: "breakfast", perPersonCost: 600 },
        { type: "half-board", perPersonCost: 1400 },
        { type: "full-board", perPersonCost: 2200 },
      ],
    });
  }
  if ((await prisma.visaService.count()) === 0) {
    await prisma.visaService.createMany({
      data: [
        { country: "Switzerland", visaType: "Schengen Tourist", processingTime: "10-15 days", cost: 9000 },
        { country: "France", visaType: "Schengen Tourist", processingTime: "10-15 days", cost: 9000 },
      ],
    });
  }

  // --- Sample CRM leads ----------------------------------------------------
  if ((await prisma.lead.count()) === 0) {
    const salesId = userByEmail["sales@redletter.test"];
    const today = new Date();
    const inXdays = (n: number) => {
      const d = new Date(today);
      d.setDate(d.getDate() + n);
      // strip the year so they recur — set to a real year for storage
      d.setFullYear(1985);
      return d;
    };
    const client = await prisma.client.create({
      data: {
        name: "Rohan & Family",
        email: "rohan@example.com",
        phone: "+91 98100 11122",
        city: "Delhi",
        birthday: inXdays(6),
        anniversary: inXdays(18),
      },
    });
    await prisma.lead.create({
      data: {
        clientId: client.id,
        ownerId: salesId,
        contactName: "Rohan Gupta",
        email: "rohan@example.com",
        phone: "+91 98100 11122",
        city: "Delhi",
        source: "website",
        destinationInterest: "Switzerland, Paris",
        travelDates: "2026-09-10 to 2026-09-18",
        paxAdults: 2,
        paxChildren: 2,
        budgetRange: "INR 8-10L",
        stage: "qualified",
        notes: "Family of 4, kids under 10, interested in snow + Disneyland, vegetarian.",
        activities: {
          create: [{ type: "note", summary: "Initial inquiry via website form.", createdBy: salesId }],
        },
      },
    });
    await prisma.lead.create({
      data: {
        ownerId: salesId,
        contactName: "Sneha Iyer",
        email: "sneha@example.com",
        phone: "+91 99000 33445",
        city: "Bengaluru",
        source: "whatsapp",
        destinationInterest: "Maldives",
        paxAdults: 2,
        budgetRange: "INR 3-4L",
        stage: "new_inquiry",
        notes: "Honeymoon, water villa preferred.",
      },
    });
  }

  console.log("Seed complete. Login with any seeded email / password123");
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
