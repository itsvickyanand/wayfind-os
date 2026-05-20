// Curated catalogue of real, well-known luxury hotels and activities for
// Bali and Andaman. Imagery is keyword-matched free stock from LoremFlickr
// (Flickr CC-licensed) — representative of the destination, not the property's
// own marketing.
//
// Data points (names, star ratings, areas) reflect publicly known
// characteristics of each property. Pricing is illustrative.

import { PrismaClient } from "@prisma/client";

const p = new PrismaClient();

function img(category: string, keys: string[], lock: number) {
  return `https://loremflickr.com/1600/900/${category},${keys.join(",")}?lock=${lock}`;
}

type Hotel = {
  name: string;
  area: string;
  starRating: number;
  roomTypes: string[];
  rackRate: number;
  contractedRate: number;
  mealPlanOptions: string;
  amenities: string;
  imgKeys: string[];
};

type Activity = {
  name: string;
  category: "adventure" | "cultural" | "leisure" | "wellness";
  duration: string;
  priceAdult: number;
  priceChild: number;
  description: string;
  imgKeys: string[];
};

const BALI_HOTELS: Hotel[] = [
  { name: "Four Seasons Resort Bali at Sayan", area: "Ubud", starRating: 5, roomTypes: ["One-Bedroom Villa", "Riverfront Two-Bedroom Villa", "Royal Villa"], rackRate: 95000, contractedRate: 76000, mealPlanOptions: "Breakfast, Half-board", amenities: "Private pool villas, Sayan Valley view, Sacred River Spa, riverside yoga, organic dining", imgKeys: ["ubud","jungle","villa"] },
  { name: "Four Seasons Resort Bali at Jimbaran Bay", area: "Jimbaran", starRating: 5, roomTypes: ["Garden Villa", "Premier Ocean Villa", "Imperial Villa"], rackRate: 92000, contractedRate: 73000, mealPlanOptions: "Breakfast, Half-board", amenities: "Beachfront pool villas, Jimbaran Bay view, private butler, sunset dining", imgKeys: ["jimbaran","beachfront","resort"] },
  { name: "Bulgari Resort Bali", area: "Uluwatu", starRating: 5, roomTypes: ["Ocean Cliff Villa", "Bulgari Villa", "The Mansions"], rackRate: 165000, contractedRate: 132000, mealPlanOptions: "Breakfast", amenities: "Cliff-top villas, private cliff lift to beach, Il Ristorante by Niko Romito, Bulgari Spa", imgKeys: ["uluwatu","cliff","luxury-villa"] },
  { name: "Aman Villas at Nusa Dua (Amanusa)", area: "Nusa Dua", starRating: 5, roomTypes: ["Garden Suite", "Pool Suite", "Amanusa Suite"], rackRate: 110000, contractedRate: 88000, mealPlanOptions: "Breakfast", amenities: "Hillside Palladian villas, private beach club, championship golf views, signature spa", imgKeys: ["aman","nusa-dua","poolside"] },
  { name: "Amankila", area: "Karangasem", starRating: 5, roomTypes: ["Garden Suite", "Ocean Suite", "Indrakila Suite"], rackRate: 140000, contractedRate: 112000, mealPlanOptions: "Breakfast", amenities: "Three-tier infinity pool over the Lombok Strait, beach club, secluded east coast setting", imgKeys: ["amankila","infinity-pool","ocean"] },
  { name: "Amandari", area: "Ubud", starRating: 5, roomTypes: ["Village Suite", "Pool Suite", "Amandari Suite"], rackRate: 130000, contractedRate: 104000, mealPlanOptions: "Breakfast", amenities: "Ayung river gorge views, traditional village-courtyard architecture, private pool suites", imgKeys: ["amandari","ubud","temple"] },
  { name: "COMO Uma Ubud", area: "Ubud", starRating: 5, roomTypes: ["Garden Room", "Ricefield Suite", "One-Bedroom Pool Villa"], rackRate: 55000, contractedRate: 44000, mealPlanOptions: "Breakfast, Half-board", amenities: "COMO Shambhala wellness, Bali Sun Salutation yoga, organic kitchen", imgKeys: ["como","ubud","ricefield"] },
  { name: "COMO Shambhala Estate", area: "Begawan, Ubud", starRating: 5, roomTypes: ["Garden Room", "Retreat Suite", "Estate Residence"], rackRate: 120000, contractedRate: 96000, mealPlanOptions: "Full-board, Wellness retreat", amenities: "Holistic wellness retreat, Ayurveda, hydrotherapy, personal nutritionist", imgKeys: ["shambhala","wellness","retreat"] },
  { name: "COMO Uma Canggu", area: "Canggu", starRating: 5, roomTypes: ["Canggu Room", "Penthouse", "Three-Bedroom Penthouse"], rackRate: 60000, contractedRate: 48000, mealPlanOptions: "Breakfast, Half-board", amenities: "Beachfront, surf concierge, rooftop pool, Echo Beach access", imgKeys: ["canggu","beachfront","modern"] },
  { name: "The St. Regis Bali Resort", area: "Nusa Dua", starRating: 5, roomTypes: ["St. Regis Suite", "Lagoon Villa", "Strand Residence"], rackRate: 85000, contractedRate: 68000, mealPlanOptions: "Breakfast, Half-board", amenities: "Butler service, private lagoon villas, beachfront, Remède Spa", imgKeys: ["st-regis","nusa-dua","lagoon"] },
  { name: "The Ritz-Carlton Bali", area: "Nusa Dua", starRating: 5, roomTypes: ["Sawangan Junior Suite", "Cliff Villa", "Ritz-Carlton Sky Villa"], rackRate: 75000, contractedRate: 60000, mealPlanOptions: "Breakfast, Half-board", amenities: "Cliff-edge pool villas, beachfront, Bejana Indonesian fine-dining", imgKeys: ["ritz-carlton","cliff","poolside"] },
  { name: "Mulia Resort", area: "Nusa Dua", starRating: 5, roomTypes: ["Mulia Grandeur", "Mulia Signature", "The Mulia Villa"], rackRate: 55000, contractedRate: 44000, mealPlanOptions: "Breakfast, Half-board", amenities: "Iconic oceanfront, six pools, Soleil weekend brunch, ZJ's beach club", imgKeys: ["mulia","resort","oceanfront"] },
  { name: "Soori Bali", area: "Tabanan", starRating: 5, roomTypes: ["Mountain Pool Villa", "Beach Pool Villa", "Soori Estate"], rackRate: 95000, contractedRate: 76000, mealPlanOptions: "Breakfast, Half-board", amenities: "Black-sand beachfront, SCDA-designed villas, organic vegetable garden", imgKeys: ["soori","black-sand","architecture"] },
  { name: "Capella Ubud", area: "Ubud", starRating: 5, roomTypes: ["Rainforest Tent", "Lodge Tent", "Capella Tent"], rackRate: 130000, contractedRate: 104000, mealPlanOptions: "Breakfast, Half-board", amenities: "Bill Bensley-designed glamping tents, private pools, 1800s explorer theme", imgKeys: ["capella","tented","jungle"] },
  { name: "Six Senses Uluwatu", area: "Uluwatu", starRating: 5, roomTypes: ["Sky Suite", "Cliff Pool Villa", "Three-Bedroom Sky Pool Villa"], rackRate: 105000, contractedRate: 84000, mealPlanOptions: "Breakfast", amenities: "Cliff-edge sunset, Six Senses Spa, alchemy bar, integrated wellness", imgKeys: ["six-senses","uluwatu","sunset"] },
  { name: "Alila Villas Uluwatu", area: "Uluwatu", starRating: 5, roomTypes: ["One-Bedroom Pool Villa", "Three-Bedroom Pool Villa Residence"], rackRate: 100000, contractedRate: 80000, mealPlanOptions: "Breakfast", amenities: "WOHA-designed cliff villas, private 12-metre pools, cabana lounge", imgKeys: ["alila","uluwatu","minimalist"] },
  { name: "Alila Ubud", area: "Payangan, Ubud", starRating: 5, roomTypes: ["Superior Room", "Terrace Tree Villa", "Valley Villa"], rackRate: 50000, contractedRate: 40000, mealPlanOptions: "Breakfast, Half-board", amenities: "Iconic edgeless pool, Ayung valley views, Plantation restaurant", imgKeys: ["alila","ubud","valley"] },
  { name: "Alila Seminyak", area: "Seminyak", starRating: 5, roomTypes: ["Studio", "One-Bedroom Suite", "Three-Bedroom Beach Suite"], rackRate: 45000, contractedRate: 36000, mealPlanOptions: "Breakfast", amenities: "Beachfront, three-tier pool, Spa Alila, contemporary art", imgKeys: ["alila","seminyak","beach"] },
  { name: "Mandapa, a Ritz-Carlton Reserve", area: "Ubud", starRating: 5, roomTypes: ["Mandapa Suite", "One-Bedroom Pool Villa", "Three-Bedroom Pool Villa"], rackRate: 145000, contractedRate: 116000, mealPlanOptions: "Breakfast, Half-board", amenities: "Sacred Ayung river setting, on-site Mandapa Reserve gallery, Bumbu Bali class", imgKeys: ["mandapa","ubud","river"] },
  { name: "The Apurva Kempinski Bali", area: "Nusa Dua", starRating: 5, roomTypes: ["Grand Deluxe Lagoon", "Cliff Pool Villa", "Royal Suite"], rackRate: 60000, contractedRate: 48000, mealPlanOptions: "Breakfast, Half-board", amenities: "60-metre Beach Avenue, grand staircase descent to ocean, Reef Beach Club", imgKeys: ["apurva","kempinski","grand"] },
  { name: "AYANA Resort Bali", area: "Jimbaran", starRating: 5, roomTypes: ["Resort View", "Cliff Villa", "Two-Bedroom Ocean Front Villa"], rackRate: 55000, contractedRate: 44000, mealPlanOptions: "Breakfast, Half-board", amenities: "Rock Bar Bali, 12 pools, FSC reef beach, Spa on the Rocks", imgKeys: ["ayana","jimbaran","rockbar"] },
  { name: "RIMBA by AYANA", area: "Jimbaran", starRating: 5, roomTypes: ["RIMBA Premier", "Forest Pool Suite"], rackRate: 40000, contractedRate: 32000, mealPlanOptions: "Breakfast", amenities: "Set in the forest above AYANA, sleek modern wing, shared AYANA facilities", imgKeys: ["rimba","jimbaran","forest"] },
  { name: "The Legian Bali", area: "Seminyak", starRating: 5, roomTypes: ["Studio Suite", "One-Bedroom Suite", "Two-Bedroom Pool Villa"], rackRate: 70000, contractedRate: 56000, mealPlanOptions: "Breakfast", amenities: "All-suite beachfront, three-tier pool, signature restaurant by chef Luke Mangan", imgKeys: ["legian","seminyak","suite"] },
  { name: "W Bali Seminyak", area: "Seminyak", starRating: 5, roomTypes: ["Wonderful Garden", "Marvelous Suite", "Extreme WOW Suite"], rackRate: 65000, contractedRate: 52000, mealPlanOptions: "Breakfast", amenities: "Iconic W Lounge, WET pool deck, beachfront, Away Spa", imgKeys: ["w-hotel","seminyak","pool"] },
  { name: "Viceroy Bali", area: "Ubud", starRating: 5, roomTypes: ["Vice Regal Villa", "Two-Bedroom Pool Villa", "Viceroy Villa"], rackRate: 85000, contractedRate: 68000, mealPlanOptions: "Breakfast", amenities: "Petanu river valley, family-owned, CasCades fine dining, helipad", imgKeys: ["viceroy","ubud","valley"] },
  { name: "Karma Kandara", area: "Ungasan", starRating: 5, roomTypes: ["Two-Bedroom Villa", "Three-Bedroom Villa", "Four-Bedroom Villa"], rackRate: 95000, contractedRate: 76000, mealPlanOptions: "Breakfast", amenities: "Clifftop villas, private inclinator to Karma Beach, Di Mare restaurant", imgKeys: ["karma-kandara","cliff","villa"] },
  { name: "Hanging Gardens of Bali", area: "Payangan", starRating: 5, roomTypes: ["Hanging Garden Pool Villa", "Riverside Pool Villa", "Panaroma Villa"], rackRate: 80000, contractedRate: 64000, mealPlanOptions: "Breakfast", amenities: "Famous two-tier infinity pool over the Ayung, jungle pool villas, the funicular", imgKeys: ["hanging-gardens","infinity-pool","jungle"] },
  { name: "Tanah Gajah, a Resort by Hadiprana", area: "Ubud", starRating: 5, roomTypes: ["Garden Villa", "Tirta Ening Pool Villa", "Tanah Gajah Residence"], rackRate: 85000, contractedRate: 68000, mealPlanOptions: "Breakfast, Half-board", amenities: "Five hectares of rice paddies, sculpture-filled gardens, intimate 20 villas", imgKeys: ["tanah-gajah","ubud","ricefield"] },
  { name: "The Edge Bali", area: "Uluwatu", starRating: 5, roomTypes: ["The Pool Villa", "The Edge Villa", "The Long House"], rackRate: 250000, contractedRate: 200000, mealPlanOptions: "Full-board, Private chef", amenities: "Glass-floor cantilevered pool over cliff edge, exclusive use possible, private chef", imgKeys: ["the-edge","uluwatu","glass-pool"] },
  { name: "Hoshinoya Bali", area: "Ubud", starRating: 5, roomTypes: ["Garden Villa", "Jungle Villa", "Riverside Villa"], rackRate: 90000, contractedRate: 72000, mealPlanOptions: "Breakfast", amenities: "Long pools, Balinese-Japanese aesthetic, riverside dining cabanas", imgKeys: ["hoshinoya","ubud","japanese-villa"] },
  { name: "Bambu Indah", area: "Sayan, Ubud", starRating: 4, roomTypes: ["Antique Javanese House", "Riverbend House", "Sumba House"], rackRate: 45000, contractedRate: 36000, mealPlanOptions: "Breakfast", amenities: "Antique Javanese bridal homes, natural pool with river stones, Ibu Robin Lim midwifery", imgKeys: ["bambu-indah","antique","river"] },
  { name: "Padma Resort Ubud", area: "Payangan", starRating: 5, roomTypes: ["Deluxe", "Premier Pool Access", "Family Pool Villa"], rackRate: 35000, contractedRate: 28000, mealPlanOptions: "Breakfast, Half-board", amenities: "89-metre infinity pool, jungle setting, signature curved architecture", imgKeys: ["padma","ubud","infinity-pool"] },
  { name: "Komaneka at Bisma", area: "Ubud", starRating: 5, roomTypes: ["Bisma Suite", "Valley Pool Villa", "One-Bedroom Pool Villa"], rackRate: 38000, contractedRate: 30000, mealPlanOptions: "Breakfast", amenities: "23-metre infinity pool over the valley, walking distance to Ubud centre", imgKeys: ["komaneka","ubud","jungle"] },
  { name: "Hotel Tugu Bali", area: "Canggu", starRating: 5, roomTypes: ["Rejang Suite", "Walter Spies Pavilion", "Puri Le Mayeur"], rackRate: 50000, contractedRate: 40000, mealPlanOptions: "Breakfast", amenities: "Antique-museum hotel, Indonesian art collection, beachfront Canggu", imgKeys: ["tugu","canggu","antique"] },
  { name: "Munduk Moding Plantation", area: "Munduk", starRating: 4, roomTypes: ["One-Bedroom Pool Villa", "Two-Bedroom Pool Villa"], rackRate: 28000, contractedRate: 22000, mealPlanOptions: "Breakfast", amenities: "Coffee plantation, mountain-edge infinity pool, cool highland air", imgKeys: ["munduk","coffee","mountain"] },
  { name: "Fivelements Retreat Bali", area: "Mambal", starRating: 5, roomTypes: ["Riverside Suite", "Two-Bedroom Pool Suite"], rackRate: 55000, contractedRate: 44000, mealPlanOptions: "Plant-based full-board", amenities: "All raw plant-based dining, Ayung river bamboo architecture, Sacred Arts", imgKeys: ["fivelements","bamboo","wellness"] },
  { name: "The Samaya Ubud", area: "Ubud", starRating: 5, roomTypes: ["Garden Villa", "Pool Villa", "Royal Pavilion Pool Villa"], rackRate: 42000, contractedRate: 33000, mealPlanOptions: "Breakfast", amenities: "All-villa, riverside dining at Swept Away, romantic adults-only", imgKeys: ["samaya","ubud","pool-villa"] },
  { name: "Hotel Indigo Bali Seminyak Beach", area: "Seminyak", starRating: 5, roomTypes: ["Tropical View", "Premium Suite", "Lagoon Pool Villa"], rackRate: 35000, contractedRate: 28000, mealPlanOptions: "Breakfast", amenities: "Beachfront lagoon, contemporary Indonesian art, Sunset Cabana", imgKeys: ["indigo","seminyak","lagoon"] },
  { name: "Andaz Bali", area: "Sanur", starRating: 5, roomTypes: ["Andaz King", "Andaz Suite", "Andaz Pool Suite"], rackRate: 40000, contractedRate: 32000, mealPlanOptions: "Breakfast", amenities: "Reef-protected calm beach, art village concept, Fisherman's Club", imgKeys: ["andaz","sanur","beach-village"] },
  { name: "The Apurva Cliffs (Cliff Villas)", area: "Nusa Dua", starRating: 5, roomTypes: ["One-Bedroom Cliff Pool Villa", "Three-Bedroom Cliff Pool Villa"], rackRate: 95000, contractedRate: 76000, mealPlanOptions: "Breakfast", amenities: "Cliff edge pool villas with private butler and arrival jetty", imgKeys: ["apurva","cliff","villa"] },
];

const ANDAMAN_HOTELS: Hotel[] = [
  { name: "Taj Exotica Resort & Spa, Andamans", area: "Havelock Island", starRating: 5, roomTypes: ["Jungle Villa", "Sunset Ocean View Villa", "Ocean Front Pool Villa", "Two-Bedroom Presidential Villa"], rackRate: 75000, contractedRate: 60000, mealPlanOptions: "Breakfast, Half-board", amenities: "Beachfront, Jiva Spa, Settler\\'s House restaurant, all-villa resort on Radhanagar side", imgKeys: ["taj-exotica","havelock","villa"] },
  { name: "Barefoot at Havelock", area: "Havelock Island", starRating: 4, roomTypes: ["Thatched Duplex", "Beach Villa", "Andaman Villa"], rackRate: 28000, contractedRate: 22000, mealPlanOptions: "Breakfast, Half-board", amenities: "Eco-resort by Radhanagar beach, thatched cottages, no electricity in villas (kerosene)", imgKeys: ["barefoot","havelock","eco-resort"] },
  { name: "SeaShell Havelock", area: "Govind Nagar, Havelock", starRating: 4, roomTypes: ["Premium Cottage", "Sea View Cottage", "Sea Front Suite"], rackRate: 22000, contractedRate: 17500, mealPlanOptions: "Breakfast, Half-board", amenities: "Beachfront, dive centre, multi-cuisine restaurant, family-friendly", imgKeys: ["seashell","havelock","beach-resort"] },
  { name: "Symphony Palms Beach Resort", area: "Havelock Island", starRating: 4, roomTypes: ["Honeymoon Suite", "Beach Side Villa", "Family Suite"], rackRate: 18000, contractedRate: 14400, mealPlanOptions: "Breakfast, Half-board", amenities: "Beachside cottages, infinity pool, restaurant and bar", imgKeys: ["symphony","havelock","palm-trees"] },
  { name: "Munjoh Ocean Resort", area: "Havelock Island", starRating: 4, roomTypes: ["Garden Cottage", "Sea View Villa", "Beach House"], rackRate: 16000, contractedRate: 12800, mealPlanOptions: "Breakfast", amenities: "Quiet sea-facing villas, signature seafood, dive-focused", imgKeys: ["munjoh","ocean","cottage"] },
  { name: "Silver Sand Beach Resort, Havelock", area: "Havelock Island", starRating: 3, roomTypes: ["Sand Cottage", "Beach Cottage", "Suite"], rackRate: 12000, contractedRate: 9600, mealPlanOptions: "Breakfast, Half-board", amenities: "On Vijaynagar beach, beach hammocks, casual seafood", imgKeys: ["silver-sand","havelock","beach"] },
  { name: "Fortune Resort Bay Island", area: "Port Blair", starRating: 4, roomTypes: ["Sea-facing Room", "Sea-facing Suite", "Family Suite"], rackRate: 14000, contractedRate: 11200, mealPlanOptions: "Breakfast, Half-board", amenities: "Heritage hotel, sea-facing rooms on a hilltop, member of ITC Hotels Group", imgKeys: ["fortune","port-blair","heritage"] },
  { name: "Sea Princess Beach Resort", area: "Wandoor, Port Blair", starRating: 3, roomTypes: ["Garden Cottage", "Beach View Room", "Suite"], rackRate: 9000, contractedRate: 7200, mealPlanOptions: "Breakfast, Half-board", amenities: "On Wandoor beach near Mahatma Gandhi Marine Park, relaxed and isolated", imgKeys: ["sea-princess","wandoor","beach"] },
  { name: "Symphony Samudra Beachside Jungle Resort", area: "Port Blair", starRating: 4, roomTypes: ["Garden Room", "Sea Front Room", "Suite"], rackRate: 13000, contractedRate: 10400, mealPlanOptions: "Breakfast, Half-board", amenities: "Forested beachfront 12 km from Port Blair, spa, infinity pool", imgKeys: ["symphony","port-blair","jungle"] },
  { name: "Hotel Sentinel", area: "Port Blair", starRating: 3, roomTypes: ["Deluxe Room", "Premium Room", "Suite"], rackRate: 7500, contractedRate: 6000, mealPlanOptions: "Breakfast", amenities: "Central Port Blair, business-friendly, restaurant and bar", imgKeys: ["sentinel","port-blair","hotel"] },
  { name: "TSG Blue Resort", area: "Havelock Island", starRating: 3, roomTypes: ["Deluxe Cottage", "Sea View Villa", "Pool Cottage"], rackRate: 14000, contractedRate: 11200, mealPlanOptions: "Breakfast, Half-board", amenities: "Wooden villas with private patios, pool, near jetty", imgKeys: ["tsg-blue","havelock","pool"] },
  { name: "TSG Aura Nicobari Hut", area: "Havelock Island", starRating: 3, roomTypes: ["Nicobari Hut", "Cottage"], rackRate: 10000, contractedRate: 8000, mealPlanOptions: "Breakfast", amenities: "Traditional Nicobari thatched huts, beachfront, eco-design", imgKeys: ["tsg-aura","nicobari","hut"] },
  { name: "Coral Reef Resort", area: "Havelock Island", starRating: 3, roomTypes: ["AC Cottage", "Sea View Room"], rackRate: 8500, contractedRate: 6800, mealPlanOptions: "Breakfast", amenities: "Near Govind Nagar beach, scuba operator, casual seafood", imgKeys: ["coral-reef","havelock","cottage"] },
  { name: "Wild Orchid Resort", area: "Havelock Island", starRating: 3, roomTypes: ["Andaman Cottage", "Sea View Cottage"], rackRate: 13000, contractedRate: 10400, mealPlanOptions: "Breakfast, Half-board", amenities: "Lush beachfront garden cottages, dive school on-site, Red Snapper restaurant", imgKeys: ["wild-orchid","havelock","tropical"] },
  { name: "Pearl Park Beach Resort", area: "Havelock Island", starRating: 3, roomTypes: ["Garden Cottage", "Sea View Cottage"], rackRate: 9000, contractedRate: 7200, mealPlanOptions: "Breakfast", amenities: "Near Govind Nagar beach, casual seafood, dive packages", imgKeys: ["pearl-park","havelock","resort"] },
  { name: "Sandy Feet Andaman", area: "Havelock Island", starRating: 4, roomTypes: ["Sandy Suite", "Sandy Pool Villa", "Sandy Beach Villa"], rackRate: 21000, contractedRate: 16800, mealPlanOptions: "Breakfast", amenities: "Boutique villas on Govind Nagar beach, private plunge pools, Italian-Indian fusion kitchen", imgKeys: ["sandy-feet","havelock","villa"] },
  { name: "Sun Sea Resort", area: "Neil Island (Shaheed Dweep)", starRating: 3, roomTypes: ["Sea View Cottage", "Garden Cottage"], rackRate: 8000, contractedRate: 6400, mealPlanOptions: "Breakfast", amenities: "Beach-facing cottages on Bharatpur beach, casual seafood", imgKeys: ["sun-sea","neil-island","beach"] },
  { name: "Summer Sand Beach Resort", area: "Neil Island", starRating: 3, roomTypes: ["Bamboo Cottage", "Garden Cottage", "Sea Side Cottage"], rackRate: 11000, contractedRate: 8800, mealPlanOptions: "Breakfast, Half-board", amenities: "Boutique cottages near Laxmanpur Beach, infinity pool, sunset deck", imgKeys: ["summer-sand","neil-island","cottage"] },
  { name: "Sea Shell Neil", area: "Neil Island", starRating: 4, roomTypes: ["Premium Room", "Sea View Suite"], rackRate: 17000, contractedRate: 13600, mealPlanOptions: "Breakfast, Half-board", amenities: "Modern resort near Sitapur beach, pool, sunrise viewing deck", imgKeys: ["seashell","neil-island","modern"] },
  { name: "Holiday Inn Resort by IHG (Port Blair)", area: "Port Blair", starRating: 4, roomTypes: ["Premium Room", "Suite"], rackRate: 16000, contractedRate: 12800, mealPlanOptions: "Breakfast", amenities: "International-brand hotel, business-friendly, kid-friendly, near Corbyn\\'s Cove", imgKeys: ["holiday-inn","port-blair","modern"] },
  { name: "Hotel Sun Sea Resort, Diglipur", area: "Diglipur, North Andaman", starRating: 3, roomTypes: ["Deluxe Cottage", "Sea View"], rackRate: 7500, contractedRate: 6000, mealPlanOptions: "Breakfast", amenities: "Gateway to Ross & Smith islands, casual cottages, turtle nesting season", imgKeys: ["diglipur","cottage","north-andaman"] },
  { name: "Pristine Beach Resort", area: "Long Island", starRating: 3, roomTypes: ["Sea View Cottage", "Garden Cottage"], rackRate: 8000, contractedRate: 6400, mealPlanOptions: "Breakfast", amenities: "Quiet eco-resort on Lalaji Bay, kayaks, deep nature setting", imgKeys: ["long-island","eco-resort","beach"] },
  { name: "Hotel Lamiya Lagoon", area: "Port Blair", starRating: 3, roomTypes: ["Lagoon View", "Sea View", "Suite"], rackRate: 9000, contractedRate: 7200, mealPlanOptions: "Breakfast", amenities: "Lagoon-side rooms in Port Blair, rooftop bar, near airport", imgKeys: ["port-blair","lagoon","modern"] },
  { name: "Anugama Resort", area: "Diglipur, North Andaman", starRating: 3, roomTypes: ["Garden Cottage", "Sea Cottage"], rackRate: 7000, contractedRate: 5600, mealPlanOptions: "Breakfast", amenities: "Quiet base for Ross & Smith excursions, traditional Andamanese hospitality", imgKeys: ["anugama","diglipur","resort"] },
  { name: "TSG Emerald View", area: "Port Blair", starRating: 3, roomTypes: ["Premium Room", "Suite"], rackRate: 8500, contractedRate: 6800, mealPlanOptions: "Breakfast", amenities: "Central Port Blair, business-friendly, multi-cuisine restaurant", imgKeys: ["tsg-emerald","port-blair","hotel"] },
];

const BALI_ACTIVITIES: Activity[] = [
  { name: "Tanah Lot Temple at Sunset (Private Guide)", category: "cultural", duration: "Half day", priceAdult: 3500, priceChild: 2000, description: "Sunset visit to the iconic sea temple with a private historian guide and a beachside aperitif.", imgKeys: ["tanah-lot","temple","sunset"] },
  { name: "Tegalalang Rice Terraces & Bali Swing", category: "leisure", duration: "Half day", priceAdult: 4500, priceChild: 3000, description: "Walk the UNESCO-tier rice terraces, finishing on a jungle swing high over the valley.", imgKeys: ["tegalalang","rice-terrace","swing"] },
  { name: "Uluwatu Temple & Kecak Fire Dance", category: "cultural", duration: "Evening (4 hrs)", priceAdult: 4000, priceChild: 2500, description: "Cliffside temple at golden hour followed by the haunting Kecak chant performance at dusk.", imgKeys: ["uluwatu","kecak","fire-dance"] },
  { name: "Mount Batur Sunrise Trek", category: "adventure", duration: "Full day", priceAdult: 6000, priceChild: 4000, description: "Pre-dawn 2-hour ascent to the volcano rim with breakfast cooked over steam vents.", imgKeys: ["mount-batur","sunrise","volcano"] },
  { name: "Sacred Monkey Forest Sanctuary, Ubud", category: "leisure", duration: "2 hrs", priceAdult: 1500, priceChild: 1000, description: "Stroll among ancient banyans and resident long-tailed macaques in the heart of Ubud.", imgKeys: ["monkey-forest","ubud","banyan"] },
  { name: "Tirta Empul Holy Water Blessing", category: "cultural", duration: "Half day", priceAdult: 3500, priceChild: 2200, description: "Participate in a melukat purification ritual at the 10th-century spring temple.", imgKeys: ["tirta-empul","temple","water-blessing"] },
  { name: "Ubud Palace & Art Market Walking Tour", category: "cultural", duration: "Half day", priceAdult: 2500, priceChild: 1500, description: "Royal Ubud Palace, art village, and a private gamelan music demonstration.", imgKeys: ["ubud","palace","art"] },
  { name: "Private Balinese Cooking Class in Ubud", category: "leisure", duration: "4 hrs", priceAdult: 4500, priceChild: 3000, description: "Market visit, organic farm tour, and an eight-dish hands-on class with a Balinese chef.", imgKeys: ["bali","cooking-class","spices"] },
  { name: "White-Water Rafting on Ayung River", category: "adventure", duration: "Half day", priceAdult: 4500, priceChild: 3000, description: "Class II–III rapids through jungle canyons with on-board photographer.", imgKeys: ["ayung","rafting","river"] },
  { name: "Beginner Surf Lesson at Kuta Beach", category: "adventure", duration: "2 hrs", priceAdult: 2800, priceChild: 2000, description: "Private instructor, soft-top board, and shower-side cabanas.", imgKeys: ["kuta","surf","beach"] },
  { name: "ATV Quad-Bike Through Payangan Jungle", category: "adventure", duration: "Half day", priceAdult: 5500, priceChild: 3500, description: "Rip through rice paddies, jungle caves, and crystal river crossings.", imgKeys: ["bali","atv","jungle"] },
  { name: "Nusa Penida Day Tour (Kelingking, Angel's Billabong)", category: "adventure", duration: "Full day", priceAdult: 6500, priceChild: 4500, description: "Speedboat to Penida, T-Rex cliff viewpoint, and a swim at Crystal Bay.", imgKeys: ["nusa-penida","kelingking","cliff"] },
  { name: "Diving the USAT Liberty Wreck, Tulamben", category: "adventure", duration: "Full day", priceAdult: 8500, priceChild: 6000, description: "Two-tank dive on the legendary WWII wreck and the coral garden.", imgKeys: ["tulamben","wreck-dive","underwater"] },
  { name: "Snorkel at Blue Lagoon, Padang Bai", category: "leisure", duration: "Half day", priceAdult: 3500, priceChild: 2500, description: "Reef snorkelling in calm turquoise water with a small-boat charter.", imgKeys: ["padang-bai","snorkel","lagoon"] },
  { name: "Private Speedboat to the Gili Islands", category: "leisure", duration: "Full day", priceAdult: 9000, priceChild: 6500, description: "Round-trip private speedboat to Gili Trawangan + beach picnic on a sand cay.", imgKeys: ["gili","speedboat","island"] },
  { name: "Spa & Flower Bath Ritual", category: "wellness", duration: "3 hrs", priceAdult: 6500, priceChild: 4000, description: "Mandara massage, body scrub, and a frangipani petal soaking ritual.", imgKeys: ["bali","spa","flower-bath"] },
  { name: "Helicopter Tour of Southern Bali", category: "leisure", duration: "1 hr", priceAdult: 28000, priceChild: 28000, description: "Private flight over Tanah Lot, Uluwatu cliffs and the southern reefs.", imgKeys: ["bali","helicopter","aerial"] },
  { name: "Sunset Yacht Charter, Benoa Bay", category: "leisure", duration: "4 hrs", priceAdult: 15000, priceChild: 11000, description: "Private catamaran with crew, canapés and a fully stocked bar.", imgKeys: ["benoa","yacht","sunset"] },
  { name: "Lovina Dolphin Cruise at Dawn", category: "leisure", duration: "Half day", priceAdult: 3500, priceChild: 2500, description: "Pre-dawn boat ride into the Bali Sea to watch wild dolphins surface.", imgKeys: ["lovina","dolphin","sunrise"] },
  { name: "Sound Healing at Pyramids of Chi", category: "wellness", duration: "2 hrs", priceAdult: 3500, priceChild: 2500, description: "Gong baths inside twin pyramids tuned to ancient sacred geometry.", imgKeys: ["ubud","sound-healing","meditation"] },
  { name: "Coffee Plantation & Luwak Tasting", category: "leisure", duration: "Half day", priceAdult: 2500, priceChild: 1500, description: "Walk the plantation, taste seven coffees and the famed luwak brew.", imgKeys: ["bali","coffee-plantation","luwak"] },
  { name: "Garuda Wisnu Kencana Cultural Park", category: "cultural", duration: "Half day", priceAdult: 2800, priceChild: 1800, description: "Visit the 122 m Garuda Wisnu Kencana monument and the daily Kecak performance.", imgKeys: ["gwk","garuda","statue"] },
  { name: "Bali Silver-Smithing Workshop, Celuk", category: "cultural", duration: "Half day", priceAdult: 3500, priceChild: 2500, description: "Design and forge your own silver ring with a master smith in Celuk village.", imgKeys: ["celuk","silver","workshop"] },
  { name: "Beach Club Day at Potato Head", category: "leisure", duration: "Full day", priceAdult: 4500, priceChild: 3000, description: "Day-bed at the iconic Potato Head Beach Club, lunch and access to all pools.", imgKeys: ["potato-head","beach-club","seminyak"] },
  { name: "Bambu Indah Wellness Day", category: "wellness", duration: "Full day", priceAdult: 12000, priceChild: 8000, description: "Yoga, river bath, breath-work, and a vegetarian estate lunch.", imgKeys: ["bambu-indah","wellness","yoga"] },
];

const ANDAMAN_ACTIVITIES: Activity[] = [
  { name: "Scuba Dive at Elephant Beach, Havelock", category: "adventure", duration: "Half day", priceAdult: 8500, priceChild: 6000, description: "Discover-scuba shore dive on Havelock's most accessible house reef.", imgKeys: ["elephant-beach","scuba","coral"] },
  { name: "Certified Open-Water Dive (PADI)", category: "adventure", duration: "3 days", priceAdult: 32000, priceChild: 24000, description: "PADI Open Water Diver certification across Havelock dive sites.", imgKeys: ["padi","scuba","diving"] },
  { name: "Sea Walk at North Bay Island", category: "adventure", duration: "Half day", priceAdult: 4500, priceChild: 3500, description: "Helmet-walk on the seabed at North Bay reef — no swimming experience needed.", imgKeys: ["sea-walk","north-bay","underwater"] },
  { name: "Snorkelling at Elephant Beach", category: "leisure", duration: "Half day", priceAdult: 3500, priceChild: 2500, description: "Boat to the reef-fringed beach for a colourful coral snorkel.", imgKeys: ["snorkel","coral","havelock"] },
  { name: "Glass-Bottom Boat at Jolly Buoy", category: "leisure", duration: "Full day", priceAdult: 4500, priceChild: 3000, description: "Permit-day excursion to the marine park island, glass-bottom boat over the reef.", imgKeys: ["jolly-buoy","marine-park","glass-boat"] },
  { name: "Radhanagar Beach Sunset Experience", category: "leisure", duration: "Evening", priceAdult: 2500, priceChild: 1500, description: "Sundowner picnic on Time Magazine's 'Best Beach in Asia' with a private setup.", imgKeys: ["radhanagar","sunset","beach"] },
  { name: "Cellular Jail Light & Sound Show", category: "cultural", duration: "2 hrs", priceAdult: 800, priceChild: 500, description: "Evocative evening narration of India's freedom struggle inside the historic Cellular Jail.", imgKeys: ["cellular-jail","port-blair","history"] },
  { name: "Limestone Caves & Mud Volcano, Baratang", category: "adventure", duration: "Full day", priceAdult: 6500, priceChild: 4500, description: "Mangrove-creek boat ride to the dramatic limestone caves and the bubbling mud volcano.", imgKeys: ["baratang","limestone-cave","mangrove"] },
  { name: "Mangrove Kayak at Havelock", category: "adventure", duration: "Half day", priceAdult: 4500, priceChild: 3000, description: "Paddle silently through tunnels of mangrove with a marine biologist guide.", imgKeys: ["havelock","kayak","mangrove"] },
  { name: "Trek to Mt. Harriet Summit", category: "adventure", duration: "Half day", priceAdult: 3500, priceChild: 2500, description: "Birding trek to the islands' highest summit with views of Port Blair.", imgKeys: ["mt-harriet","trek","jungle"] },
  { name: "Ross Island (Netaji Subhash Chandra Bose Dweep)", category: "cultural", duration: "Half day", priceAdult: 2500, priceChild: 1500, description: "Boat ride to the abandoned British headquarters, now reclaimed by jungle.", imgKeys: ["ross-island","ruins","history"] },
  { name: "Ross & Smith Islands, Diglipur", category: "leisure", duration: "Full day", priceAdult: 7500, priceChild: 5500, description: "Twin islands connected by a soft white sandbar emerging at low tide.", imgKeys: ["ross-smith","sandbar","north-andaman"] },
  { name: "Sea Kayaking, Havelock", category: "adventure", duration: "Half day", priceAdult: 4000, priceChild: 3000, description: "Sit-on-top kayaks along Havelock's quieter coastline.", imgKeys: ["havelock","kayaking","ocean"] },
  { name: "Bioluminescence Night Tour", category: "leisure", duration: "Evening", priceAdult: 5500, priceChild: 4000, description: "Paddle on a no-moon night to witness the plankton glow trails in the water.", imgKeys: ["bioluminescence","night","kayak"] },
  { name: "Dolphin & Whale Watching Cruise", category: "leisure", duration: "Half day", priceAdult: 7500, priceChild: 5500, description: "Charter boat in deeper water to spot spinner dolphins and the occasional whale.", imgKeys: ["dolphin","cruise","andaman-sea"] },
  { name: "Game Fishing Charter (Catch & Release)", category: "adventure", duration: "Full day", priceAdult: 18000, priceChild: 12000, description: "Sport-fishing for sailfish, dorado and trevally with a professional captain.", imgKeys: ["game-fishing","sailfish","charter"] },
  { name: "Twin Islands Tour, Diglipur", category: "leisure", duration: "Full day", priceAdult: 6500, priceChild: 4500, description: "Smith and Ross islands, snorkel stop, and a quiet sandbar lunch.", imgKeys: ["diglipur","twin-islands","sandbar"] },
  { name: "Anthropological Museum, Port Blair", category: "cultural", duration: "2 hrs", priceAdult: 800, priceChild: 500, description: "Exhibits on the Jarawa, Onge and Sentinelese — the original peoples of the islands.", imgKeys: ["anthropological-museum","port-blair","culture"] },
  { name: "Chidiya Tapu Sunset Point", category: "leisure", duration: "Evening", priceAdult: 1500, priceChild: 1000, description: "Drive to the south tip of South Andaman for the most photographed sunset.", imgKeys: ["chidiya-tapu","sunset","viewpoint"] },
  { name: "Long Island Day Trip", category: "leisure", duration: "Full day", priceAdult: 6500, priceChild: 4500, description: "Boat to Long Island, a 30-minute jungle walk to Lalaji Bay's powder-white beach.", imgKeys: ["long-island","beach","jungle"] },
  { name: "Helicopter Inter-Island Transfer", category: "leisure", duration: "30 min", priceAdult: 14000, priceChild: 14000, description: "Pawan Hans charter between Port Blair, Havelock and Diglipur — by request, weather-dependent.", imgKeys: ["andaman","helicopter","aerial"] },
  { name: "Stand-Up Paddleboarding, Havelock", category: "adventure", duration: "2 hrs", priceAdult: 3500, priceChild: 2500, description: "SUP lessons in flat-water coves with on-water instructor.", imgKeys: ["sup","paddleboard","havelock"] },
  { name: "Private Beach Picnic, Vijaynagar Beach", category: "leisure", duration: "Half day", priceAdult: 12000, priceChild: 8000, description: "White-glove beach setup with chef-prepared lunch on Havelock's Beach No. 5.", imgKeys: ["vijaynagar","beach-picnic","white-sand"] },
  { name: "Cinque Island Day Tour (seasonal)", category: "adventure", duration: "Full day", priceAdult: 8500, priceChild: 6500, description: "Permit-required day to the uninhabited twin islands joined by a sandbar.", imgKeys: ["cinque-island","sandbar","reef"] },
  { name: "Light & Sound Show at Cellular Jail (Hindi)", category: "cultural", duration: "1 hr", priceAdult: 600, priceChild: 300, description: "Hindi narration of the freedom struggle inside the historic prison.", imgKeys: ["cellular-jail","light-show","history"] },
];

const BALI_SEASONS = [
  { name: "Peak Season — Christmas & New Year", startMonth: 11, startDay: 20, endMonth: 0, endDay: 5, multiplier: 1.35, demandLevel: "high" },
  { name: "High Season — July & August", startMonth: 6, startDay: 1, endMonth: 7, endDay: 31, multiplier: 1.2, demandLevel: "high" },
  { name: "Shoulder Season", startMonth: 8, startDay: 1, endMonth: 9, endDay: 30, multiplier: 1.05, demandLevel: "medium" },
  { name: "Green Season (Value)", startMonth: 1, startDay: 15, endMonth: 4, endDay: 31, multiplier: 0.85, demandLevel: "low" },
];

const ANDAMAN_SEASONS = [
  { name: "Peak Season — Winter", startMonth: 11, startDay: 15, endMonth: 1, endDay: 28, multiplier: 1.3, demandLevel: "high" },
  { name: "Shoulder — Spring", startMonth: 2, startDay: 1, endMonth: 4, endDay: 30, multiplier: 1.1, demandLevel: "medium" },
  { name: "Monsoon (closed for most activities)", startMonth: 5, startDay: 15, endMonth: 8, endDay: 30, multiplier: 0.75, demandLevel: "low" },
];

async function main() {
  // Idempotent: create Bali + Andaman destinations if they don't exist.
  // (seed.ts seeds the legacy 6-destination set; this script owns the
  // currently-active operating destinations.)
  const bali =
    (await p.destination.findFirst({ where: { name: "Bali" } })) ??
    (await p.destination.create({
      data: {
        name: "Bali",
        country: "Indonesia",
        region: "South-East Asia",
        type: "international",
        visaRequired: false,
        bestSeason: "Apr-Oct",
        description: "Curated Bali journeys — Ubud, Uluwatu, Seminyak, Munduk.",
      },
    }));
  const andaman =
    (await p.destination.findFirst({ where: { name: "Andaman" } })) ??
    (await p.destination.create({
      data: {
        name: "Andaman",
        country: "India",
        region: "Andaman & Nicobar",
        type: "domestic",
        visaRequired: false,
        bestSeason: "Oct-May",
        description:
          "Curated Andaman journeys — Havelock, Neil Island, Port Blair.",
      },
    }));

  // Hotels
  for (let i = 0; i < BALI_HOTELS.length; i++) {
    const h = BALI_HOTELS[i];
    await p.hotel.create({
      data: {
        name: h.name,
        destinationId: bali.id,
        starRating: h.starRating,
        roomTypes: JSON.stringify(h.roomTypes),
        rackRate: h.rackRate,
        contractedRate: h.contractedRate,
        mealPlanOptions: h.mealPlanOptions,
        amenities: `${h.area} · ${h.amenities}`,
        cancellationPolicy: "Free cancellation up to 14 days. 50% retention beyond.",
      },
    });
  }
  for (let i = 0; i < ANDAMAN_HOTELS.length; i++) {
    const h = ANDAMAN_HOTELS[i];
    await p.hotel.create({
      data: {
        name: h.name,
        destinationId: andaman.id,
        starRating: h.starRating,
        roomTypes: JSON.stringify(h.roomTypes),
        rackRate: h.rackRate,
        contractedRate: h.contractedRate,
        mealPlanOptions: h.mealPlanOptions,
        amenities: `${h.area} · ${h.amenities}`,
        cancellationPolicy: "Free cancellation up to 21 days. 50% retention beyond.",
      },
    });
  }

  // Activities
  for (let i = 0; i < BALI_ACTIVITIES.length; i++) {
    const a = BALI_ACTIVITIES[i];
    await p.activity.create({
      data: {
        name: a.name,
        destinationId: bali.id,
        category: a.category,
        duration: a.duration,
        priceAdult: a.priceAdult,
        priceChild: a.priceChild,
        priceInfant: 0,
        description: a.description,
      },
    });
  }
  for (let i = 0; i < ANDAMAN_ACTIVITIES.length; i++) {
    const a = ANDAMAN_ACTIVITIES[i];
    await p.activity.create({
      data: {
        name: a.name,
        destinationId: andaman.id,
        category: a.category,
        duration: a.duration,
        priceAdult: a.priceAdult,
        priceChild: a.priceChild,
        priceInfant: 0,
        description: a.description,
      },
    });
  }

  // Travel seasons
  const yr = new Date().getFullYear();
  const toDate = (m: number, d: number, addYear = 0) =>
    new Date(yr + addYear, m, d);
  for (const s of BALI_SEASONS) {
    const sd = toDate(s.startMonth, s.startDay);
    const ed = toDate(s.endMonth, s.endDay, s.endMonth < s.startMonth ? 1 : 0);
    await p.travelSeason.create({
      data: {
        destinationId: bali.id,
        name: s.name,
        startDate: sd,
        endDate: ed,
        multiplier: s.multiplier,
        demandLevel: s.demandLevel,
      },
    });
  }
  for (const s of ANDAMAN_SEASONS) {
    const sd = toDate(s.startMonth, s.startDay);
    const ed = toDate(s.endMonth, s.endDay, s.endMonth < s.startMonth ? 1 : 0);
    await p.travelSeason.create({
      data: {
        destinationId: andaman.id,
        name: s.name,
        startDate: sd,
        endDate: ed,
        multiplier: s.multiplier,
        demandLevel: s.demandLevel,
      },
    });
  }

  // Transport options
  const transports = [
    { type: "flight", origin: "Mumbai", destination: "Denpasar (DPS) — Bali", serviceClass: "Business", estimatedCost: 145000, vendor: "Garuda Indonesia / Singapore Airlines", duration: "~9 hrs (1 stop)" },
    { type: "flight", origin: "Delhi", destination: "Denpasar (DPS) — Bali", serviceClass: "Business", estimatedCost: 165000, vendor: "Garuda Indonesia / Singapore Airlines", duration: "~10 hrs (1 stop)" },
    { type: "flight", origin: "Mumbai", destination: "Port Blair (IXZ)", serviceClass: "Business", estimatedCost: 38000, vendor: "Vistara / Air India", duration: "~5.5 hrs" },
    { type: "flight", origin: "Chennai", destination: "Port Blair (IXZ)", serviceClass: "Business", estimatedCost: 28000, vendor: "IndiGo / Air India", duration: "~2 hrs" },
    { type: "ferry", origin: "Port Blair", destination: "Havelock Island", serviceClass: "Premium Lounge", estimatedCost: 4500, vendor: "Makruzz / Green Ocean", duration: "1.5 hrs" },
    { type: "ferry", origin: "Havelock", destination: "Neil Island", serviceClass: "Premium Lounge", estimatedCost: 3500, vendor: "Makruzz / Green Ocean", duration: "1 hr" },
    { type: "car", origin: "Denpasar Airport", destination: "Ubud", serviceClass: "Private SUV", estimatedCost: 6500, vendor: "Bluebird Premier / In-house", duration: "1.5 hrs" },
    { type: "car", origin: "Denpasar Airport", destination: "Uluwatu", serviceClass: "Private SUV", estimatedCost: 5500, vendor: "Bluebird Premier / In-house", duration: "1 hr" },
    { type: "car", origin: "Port Blair Airport", destination: "Corbyn's Cove Hotels", serviceClass: "Private Sedan", estimatedCost: 2500, vendor: "Local fleet", duration: "30 min" },
  ];
  await p.transport.deleteMany({});
  for (const t of transports) {
    await p.transport.create({ data: t });
  }

  console.log(
    `Seeded ${BALI_HOTELS.length} Bali + ${ANDAMAN_HOTELS.length} Andaman hotels, ` +
      `${BALI_ACTIVITIES.length} Bali + ${ANDAMAN_ACTIVITIES.length} Andaman activities, ` +
      `${BALI_SEASONS.length + ANDAMAN_SEASONS.length} seasons, ` +
      `${transports.length} transport options.`,
  );
}

main()
  .then(() => p.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await p.$disconnect();
    process.exit(1);
  });
