// Curated free stock imagery for every Bali + Andaman hotel, activity, and
// transport option. Mix of verified Unsplash photo IDs and Lorem-Picsum
// seeded URLs (deterministic per seed). Picsum sources from Unsplash too so
// the visual quality stays cohesive.

import { PrismaClient } from "@prisma/client";

const p = new PrismaClient();

const u = (id: string, w = 1600) =>
  `https://images.unsplash.com/photo-${id}?w=${w}&q=80&auto=format&fit=crop`;
const pic = (seed: string, w = 1600, h = 900) =>
  `https://picsum.photos/seed/${seed}/${w}/${h}`;

// Verified Unsplash hospitality / nature photo pool (curl-tested).
const LUXURY: string[] = [
  u("1540541338287-41700207dee6"),
  u("1531973576160-7125cd663d86"),
  u("1571896349842-33c89424de2d"),
  u("1604999333679-b86d54738315"),
  u("1573843981267-be1999ff37cd"),
  u("1593693397690-362cb9666fc2"),
  u("1559827260-dc66d52bef19"),
  u("1507525428034-b723cf961d3e"),
  u("1559030623-0226b1241edd"),
  u("1518684079-3c830dcef090"),
];

const HERO_BALI_TEMPLE = u("1537996194471-e657df975ab4");
const HERO_ANDAMAN = u("1583212292454-1fe6229603b7");
const HELI = u("1517400508447-f8dd518b86db");
const YACHT = u("1567899378494-47b22a2ae96a");
const JET = u("1556388158-158ea5ccacbd");

function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

function pickN<T>(arr: T[], n: number, key: string): T[] {
  const h = hash(key);
  const out: T[] = [];
  for (let i = 0; i < n; i++) out.push(arr[(h + i * 7) % arr.length]);
  return out;
}

function picsumPool(seedRoot: string, n: number, key: string): string[] {
  const h = hash(key);
  return Array.from({ length: n }, (_, i) =>
    pic(`${seedRoot}-${(h + i * 13) % 200}`),
  );
}

async function main() {
  const hotels = await p.hotel.findMany();
  const activities = await p.activity.findMany();
  const transports = await p.transport.findMany();

  let hotelCount = 0;
  for (const h of hotels) {
    const isBali =
      (await p.destination.findUnique({ where: { id: h.destinationId } }))
        ?.name === "Bali";
    const themed = isBali ? "bali-villa" : "andaman-resort";
    // First image: one of the verified luxury photos chosen deterministically
    // by the hotel name. Then three themed Picsum shots for the gallery.
    const gallery = [
      pickN(LUXURY, 1, h.name + "-cover")[0],
      ...picsumPool(themed, 3, h.name),
    ];
    await p.hotel.update({
      where: { id: h.id },
      data: { imageUrls: JSON.stringify(gallery) },
    });
    hotelCount++;
  }

  let actCount = 0;
  for (const a of activities) {
    // Category-driven Picsum seeds layered onto one luxury photo.
    const seedRoot =
      a.category === "adventure"
        ? "tropical-adventure"
        : a.category === "cultural"
          ? "bali-temple"
          : a.category === "wellness"
            ? "spa-wellness"
            : "tropical-leisure";
    const gallery = [
      pickN(LUXURY, 1, a.name + "-cover")[0],
      ...picsumPool(seedRoot, 2, a.name),
    ];
    await p.activity.update({
      where: { id: a.id },
      data: { imageUrls: JSON.stringify(gallery) },
    });
    actCount++;
  }

  let trCount = 0;
  for (const t of transports) {
    let urls: string[] = [];
    const key = `${t.origin}-${t.destination}-${t.type}`;
    if (t.type === "flight") {
      urls = [JET, ...picsumPool("private-jet", 2, key)];
    } else if (t.type === "ferry") {
      urls = picsumPool("ferry-tropical", 3, key);
    } else if (t.type === "yacht") {
      urls = [YACHT, ...picsumPool("yacht-charter", 2, key)];
    } else if (t.type === "helicopter") {
      urls = [HELI, ...picsumPool("helicopter-tropical", 2, key)];
    } else {
      urls = picsumPool("luxury-suv", 2, key);
    }
    await p.transport.update({
      where: { id: t.id },
      data: { imageUrls: JSON.stringify(urls) },
    });
    trCount++;
  }

  // Also confirm destination heroes are set with our verified URLs.
  await p.destination.updateMany({
    where: { name: "Bali" },
    data: { coverUrl: HERO_BALI_TEMPLE },
  });
  await p.destination.updateMany({
    where: { name: "Andaman" },
    data: { coverUrl: HERO_ANDAMAN },
  });

  console.log(
    `Imaged ${hotelCount} hotels, ${actCount} activities, ${trCount} transports.`,
  );
}

main()
  .then(() => p.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await p.$disconnect();
    process.exit(1);
  });
