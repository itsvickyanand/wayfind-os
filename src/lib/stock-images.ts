/**
 * Free stock-image fallbacks for the client portal.
 *
 * The portal prefers a destination's own `coverUrl` from the database.
 * When that is missing (which is currently the case for most rows since
 * the seed doesn't populate cover URLs), we fall back to a curated set of
 * Unsplash photos so the hero is never blank or a flat gradient.
 *
 * Unsplash's source CDN delivers these directly — no API key, free for
 * commercial use under the Unsplash licence. We pin specific photo IDs +
 * `w=` / `q=` query parameters so the URL is stable and image weight is
 * controlled (each hero loads ~250-350 KB).
 *
 * To extend: drop a new destination key + Unsplash photo ID below.
 * Match is case-insensitive and substring-based, so "Bali" matches
 * "Bali, Indonesia", "Ubud, Bali", etc.
 */

type StockImage = {
  url: string;
  /** Human-readable credit shown in tiny print at the bottom of the hero. */
  credit: string;
  /** Optional looping background video. When present, the portal hero
   *  renders a <video> with the still image as its poster, falling back
   *  to the image if the browser can't play it. */
  videoUrl?: string;
};

// Unsplash IDs are stable; URL format documented at https://unsplash.com/documentation#dynamically-resizable-images
function unsplash(id: string, w = 1920): string {
  return `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=80`;
}

/** Destination → hero image. Add more as the catalogue expands. */
const HERO_IMAGES: Record<string, StockImage> = {
  bali: {
    url: unsplash("1604999333679-b86d54738315"), // Bali rice terraces
    credit: "Photo · Cassie Matias / Unsplash",
    videoUrl: "/videos/bali-hero.mp4", // 4K drone footage in public/videos
  },
  ubud: {
    url: unsplash("1604999333679-b86d54738315"),
    credit: "Photo · Cassie Matias / Unsplash",
    videoUrl: "/videos/bali-hero.mp4",
  },
  uluwatu: {
    url: unsplash("1537996194471-e657df975ab4"), // Bali cliffs / temple
    credit: "Photo · Niklas Weiss / Unsplash",
    videoUrl: "/videos/bali-hero.mp4",
  },
  seminyak: {
    url: unsplash("1559628233-100c798642d4"), // Bali beach
    credit: "Photo · Sebastian Pena Lambarri / Unsplash",
    videoUrl: "/videos/bali-hero.mp4",
  },
  andaman: {
    url: unsplash("1583212292454-1fe6229603b7"), // tropical island beach
    credit: "Photo · Pratiksha Mohanty / Unsplash",
  },
  havelock: {
    url: unsplash("1559628233-100c798642d4"),
    credit: "Photo · Sebastian Pena Lambarri / Unsplash",
  },
  "port blair": {
    url: unsplash("1583212292454-1fe6229603b7"),
    credit: "Photo · Pratiksha Mohanty / Unsplash",
  },
  goa: {
    url: unsplash("1512343879784-a960bf40e7f2"), // Goa palm beach
    credit: "Photo · Karthikeya Gangapatnam / Unsplash",
  },
  kerala: {
    url: unsplash("1602216056096-3b40cc0c9944"), // Kerala backwaters
    credit: "Photo · Sumeet Singh / Unsplash",
  },
  rajasthan: {
    url: unsplash("1599661046827-9a64bb68a72c"), // Rajasthan / Jaipur
    credit: "Photo · Annie Spratt / Unsplash",
  },
  maldives: {
    url: unsplash("1514282401047-d79a71a590e8"), // Maldives overwater villa
    credit: "Photo · Ishan @seefromthesky / Unsplash",
  },
  thailand: {
    url: unsplash("1528181304800-259b08848526"), // Thailand longtail boats
    credit: "Photo · Mathew Schwartz / Unsplash",
  },
  dubai: {
    url: unsplash("1512453979798-5ea266f8880c"), // Dubai skyline
    credit: "Photo · Wael Hneini / Unsplash",
  },
};

/** Generic tropical / luxury travel fallback for unmapped destinations. */
const GENERIC: StockImage = {
  url: unsplash("1469854523086-cc02fe5d8800"), // soft tropical scene
  credit: "Photo · Sean O. / Unsplash",
};

/**
 * Look up a stock image for a destination name. Substring + case-insensitive
 * so "Bali, Indonesia" or "Ubud · Bali" both resolve correctly.
 */
export function heroStockImage(
  destinationName?: string | null,
): StockImage {
  if (!destinationName) return GENERIC;
  const key = destinationName.toLowerCase();
  for (const k of Object.keys(HERO_IMAGES)) {
    if (key.includes(k)) return HERO_IMAGES[k];
  }
  return GENERIC;
}
