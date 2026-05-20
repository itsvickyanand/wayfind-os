// Sets `subArea` on every Hotel and Activity for Bali + Andaman by:
//   - Hotel: extract the prefix of `amenities` (we seeded them as "Ubud · …")
//   - Activity: keyword-match name + description against known area buckets.
// Idempotent.

import { PrismaClient } from "@prisma/client";

const p = new PrismaClient();

const BALI_AREAS: { keyword: RegExp; area: string }[] = [
  { keyword: /\b(ubud|sayan|payangan|begawan|mambal|tegalalang|tirta empul|monkey forest|pyramids of chi|fivelements|munduk|bambu indah|tanah gajah|capella|amandari|alila ubud|como uma ubud|como shambhala|hoshinoya|viceroy|hanging gardens|mandapa|komaneka|samaya ubud|silver-smithing|celuk)\b/i, area: "Ubud" },
  { keyword: /\b(uluwatu|kecak|bulgari|six senses uluwatu|alila villas uluwatu|the edge|karma kandara|ungasan|garuda wisnu|gwk)\b/i, area: "Uluwatu" },
  { keyword: /\b(seminyak|legian|w bali|potato head|alila seminyak|hotel indigo)\b/i, area: "Seminyak" },
  { keyword: /\b(canggu|echo beach|tugu bali|como uma canggu)\b/i, area: "Canggu" },
  { keyword: /\b(jimbaran|four seasons jimbaran|ayana|rimba|sundara)\b/i, area: "Jimbaran" },
  { keyword: /\b(nusa dua|st\. regis|ritz-carlton|mulia|apurva|kempinski|aman villas at nusa dua|amanusa)\b/i, area: "Nusa Dua" },
  { keyword: /\b(sanur|andaz)\b/i, area: "Sanur" },
  { keyword: /\b(karangasem|amankila|alila manggis|tulamben|padang bai|blue lagoon)\b/i, area: "East Bali" },
  { keyword: /\b(tabanan|soori|tanah lot)\b/i, area: "Tabanan" },
  { keyword: /\b(lovina|munduk|north bali)\b/i, area: "North Bali" },
  { keyword: /\b(mount batur|kintamani)\b/i, area: "Mount Batur" },
  { keyword: /\b(nusa penida|kelingking|crystal bay|gili)\b/i, area: "Nusa Penida" },
  { keyword: /\b(kuta)\b/i, area: "Kuta" },
  { keyword: /\b(benoa)\b/i, area: "Benoa" },
];

const ANDAMAN_AREAS: { keyword: RegExp; area: string }[] = [
  { keyword: /\b(havelock|swaraj dweep|radhanagar|elephant beach|govind nagar|vijaynagar|kalapathar|barefoot|seashell havelock|symphony palms|munjoh|silver sand beach resort|tsg blue|tsg aura|coral reef|wild orchid|pearl park|sandy feet)\b/i, area: "Havelock" },
  { keyword: /\b(neil island|shaheed dweep|bharatpur|laxmanpur|sitapur|sun sea|summer sand)\b/i, area: "Neil Island" },
  { keyword: /\b(port blair|cellular jail|ross island|netaji subhash chandra bose dweep|corbyn|chidiya tapu|mt\. harriet|fortune.*bay island|sea princess|symphony samudra|sentinel|holiday inn|tsg emerald|lamiya|wandoor|jolly buoy|anthropological)\b/i, area: "Port Blair" },
  { keyword: /\b(diglipur|north andaman|ross & smith|smith and ross|anugama|diglipur)\b/i, area: "Diglipur" },
  { keyword: /\b(long island|lalaji bay|pristine beach)\b/i, area: "Long Island" },
  { keyword: /\b(baratang|limestone cave|mud volcano|mangrove)\b/i, area: "Baratang" },
  { keyword: /\b(north bay)\b/i, area: "North Bay" },
  { keyword: /\b(cinque)\b/i, area: "Cinque Island" },
];

function detectArea(text: string, table: { keyword: RegExp; area: string }[]) {
  for (const t of table) if (t.keyword.test(text)) return t.area;
  return null;
}

async function main() {
  const bali = await p.destination.findFirst({ where: { name: "Bali" } });
  const andaman = await p.destination.findFirst({ where: { name: "Andaman" } });
  if (!bali || !andaman) throw new Error("destinations missing");

  // HOTELS
  const hotels = await p.hotel.findMany();
  let hotelOk = 0;
  for (const h of hotels) {
    let area: string | null = null;
    // Prefer the area we encoded as the prefix of amenities ("Ubud · …").
    if (h.amenities) {
      const m = h.amenities.match(/^([^·]+?)\s*·/);
      if (m && m[1].trim().length > 0 && m[1].length < 40)
        area = m[1].trim();
    }
    if (!area) {
      const table =
        h.destinationId === bali.id ? BALI_AREAS : ANDAMAN_AREAS;
      area = detectArea(`${h.name} ${h.amenities ?? ""}`, table);
    }
    if (area) {
      await p.hotel.update({ where: { id: h.id }, data: { subArea: area } });
      hotelOk++;
    }
  }

  // ACTIVITIES
  const activities = await p.activity.findMany();
  let actOk = 0;
  for (const a of activities) {
    const table =
      a.destinationId === bali.id ? BALI_AREAS : ANDAMAN_AREAS;
    const area = detectArea(`${a.name} ${a.description ?? ""}`, table);
    if (area) {
      await p.activity.update({ where: { id: a.id }, data: { subArea: area } });
      actOk++;
    }
  }
  console.log(
    `Backfilled subArea on ${hotelOk}/${hotels.length} hotels and ${actOk}/${activities.length} activities.`,
  );
}

main()
  .then(() => p.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await p.$disconnect();
    process.exit(1);
  });
