import { prisma } from "@/lib/prisma";
import { getSetting, setSetting } from "@/lib/settings";

// Brand identity is a configurable SystemSetting bag. Two presets ship by
// default (WayFind Trips and Red Letter Holidays); the admin can switch the
// active preset or hand-tune any field. Every PDF / portal / invite consumes
// these values — never hard-code a brand string.
export const BRAND_KEYS = {
  active: "brand_active", // "wayfind" | "redletter" | "custom"
  name: "brand_name",
  legalName: "brand_legal_name",
  tagline: "brand_tagline",
  website: "brand_website",
  instagram: "brand_instagram",
  primaryEmail: "brand_email",
  primaryPhone: "brand_phone",
  primaryColor: "brand_color_primary",
  accentColor: "brand_color_accent",
  logoUrl: "brand_logo_url",
  offices: "brand_offices", // JSON [{label, addressLines: []}]
  awards: "brand_awards",   // JSON [{label, count, source}]
  tripIdPrefix: "brand_trip_id_prefix",
  defaultWayfinder: "brand_default_wayfinder", // JSON {name, phone}
  seasonLabel: "brand_season_label", // e.g. "SEASON 2025/26"
} as const;

export type BrandOffice = { label: string; addressLines: string[] };
export type BrandAward = { label: string; count?: string; source?: string };
export type BrandWayfinder = { name: string; phone: string };

export type Brand = {
  active: string;
  name: string;
  legalName: string;
  tagline: string;
  website: string;
  instagram: string;
  email: string;
  phone: string;
  primaryColor: string;
  accentColor: string;
  logoUrl: string | null;
  offices: BrandOffice[];
  awards: BrandAward[];
  tripIdPrefix: string;
  defaultWayfinder: BrandWayfinder | null;
  seasonLabel: string;
};

const WAYFIND_PRESET: Brand = {
  active: "wayfind",
  name: "WayFind Trips",
  legalName: "WAYFIND TRIPS PRIVATE LIMITED",
  tagline: "Trips on your tips — discover wonders with us.",
  website: "wayfindtrips.com",
  instagram: "@wayfindtrips",
  email: "hello@wayfindtrips.com",
  phone: "+91 7400013770",
  primaryColor: "#1A2944",  // logo navy
  accentColor: "#F79320",   // logo orange
  logoUrl: "/wft-logo-white.svg",
  offices: [
    {
      label: "A & N ISLANDS",
      addressLines: [
        "1st Floor, H3/104 Kar Niwas",
        "Opp Bandhan Bank, Bathubasti, Port Blair",
      ],
    },
    {
      label: "MUMBAI",
      addressLines: [
        "B-128, 1st Floor, Neptune Magnet Mall, EBD",
        "Lal Bahadur Shastri Marg, Bhandup West",
        "Mumbai, MH 400078",
      ],
    },
  ],
  awards: [
    {
      label: "TripAdvisor Travellers' Choice 2025",
      count: "304",
      source: "TripAdvisor Reviews",
    },
    { label: "5-star rated", count: "242", source: "Google Reviews" },
    { label: "Travellers served", count: "2000+", source: "WayFind Trips" },
  ],
  tripIdPrefix: "WFT",
  defaultWayfinder: { name: "Prajna Brata Kar", phone: "+91-7400013770" },
  seasonLabel: "SEASON 2025/26",
};

const REDLETTER_PRESET: Brand = {
  active: "redletter",
  name: "Red Letter Holidays",
  legalName: "RED LETTER HOLIDAYS PRIVATE LIMITED",
  tagline: "Private journeys, hand-crafted by people who know India.",
  website: "www.redletterholidays.com",
  instagram: "@redletterholidays",
  email: "concierge@redletterholidays.com",
  phone: "+91 124 000 0000",
  primaryColor: "#1a1714",
  accentColor: "#c8102e",
  logoUrl: null,
  offices: [
    {
      label: "GURUGRAM",
      addressLines: ["Cyber Hub, DLF Phase 2", "Gurugram, HR 122002"],
    },
  ],
  awards: [],
  tripIdPrefix: "RLH",
  defaultWayfinder: null,
  seasonLabel: "SEASON 2025/26",
};

export const BRAND_PRESETS: Record<string, Brand> = {
  wayfind: WAYFIND_PRESET,
  redletter: REDLETTER_PRESET,
};

function safeJson<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export async function getBrand(): Promise<Brand> {
  const active = (await getSetting(BRAND_KEYS.active)) ?? "wayfind";
  const base = BRAND_PRESETS[active] ?? WAYFIND_PRESET;
  // overlay any individual overrides
  const [
    name,
    legalName,
    tagline,
    website,
    instagram,
    email,
    phone,
    primaryColor,
    accentColor,
    logoUrl,
    offices,
    awards,
    tripIdPrefix,
    defaultWayfinder,
    seasonLabel,
  ] = await Promise.all([
    getSetting(BRAND_KEYS.name),
    getSetting(BRAND_KEYS.legalName),
    getSetting(BRAND_KEYS.tagline),
    getSetting(BRAND_KEYS.website),
    getSetting(BRAND_KEYS.instagram),
    getSetting(BRAND_KEYS.primaryEmail),
    getSetting(BRAND_KEYS.primaryPhone),
    getSetting(BRAND_KEYS.primaryColor),
    getSetting(BRAND_KEYS.accentColor),
    getSetting(BRAND_KEYS.logoUrl),
    getSetting(BRAND_KEYS.offices),
    getSetting(BRAND_KEYS.awards),
    getSetting(BRAND_KEYS.tripIdPrefix),
    getSetting(BRAND_KEYS.defaultWayfinder),
    getSetting(BRAND_KEYS.seasonLabel),
  ]);
  return {
    active,
    name: name ?? base.name,
    legalName: legalName ?? base.legalName,
    tagline: tagline ?? base.tagline,
    website: website ?? base.website,
    instagram: instagram ?? base.instagram,
    email: email ?? base.email,
    phone: phone ?? base.phone,
    primaryColor: primaryColor ?? base.primaryColor,
    accentColor: accentColor ?? base.accentColor,
    logoUrl: logoUrl ?? base.logoUrl,
    offices: safeJson(offices, base.offices),
    awards: safeJson(awards, base.awards),
    tripIdPrefix: tripIdPrefix ?? base.tripIdPrefix,
    defaultWayfinder: safeJson(defaultWayfinder, base.defaultWayfinder),
    seasonLabel: seasonLabel ?? base.seasonLabel,
  };
}

export async function applyBrandPreset(preset: "wayfind" | "redletter") {
  await setSetting(BRAND_KEYS.active, preset);
}

export async function updateBrand(patch: Partial<Brand>) {
  const writes: Promise<unknown>[] = [];
  const setIf = (key: string, v: unknown) => {
    if (v === undefined) return;
    writes.push(
      setSetting(
        key,
        typeof v === "string" ? v : JSON.stringify(v ?? null),
      ),
    );
  };
  setIf(BRAND_KEYS.name, patch.name);
  setIf(BRAND_KEYS.legalName, patch.legalName);
  setIf(BRAND_KEYS.tagline, patch.tagline);
  setIf(BRAND_KEYS.website, patch.website);
  setIf(BRAND_KEYS.instagram, patch.instagram);
  setIf(BRAND_KEYS.primaryEmail, patch.email);
  setIf(BRAND_KEYS.primaryPhone, patch.phone);
  setIf(BRAND_KEYS.primaryColor, patch.primaryColor);
  setIf(BRAND_KEYS.accentColor, patch.accentColor);
  setIf(BRAND_KEYS.logoUrl, patch.logoUrl);
  setIf(BRAND_KEYS.offices, patch.offices);
  setIf(BRAND_KEYS.awards, patch.awards);
  setIf(BRAND_KEYS.tripIdPrefix, patch.tripIdPrefix);
  setIf(BRAND_KEYS.defaultWayfinder, patch.defaultWayfinder);
  setIf(BRAND_KEYS.seasonLabel, patch.seasonLabel);
  await Promise.all(writes);
}

// Generate the next Trip ID for an itinerary. Uses the brand prefix +
// a monotonically increasing 7-digit suffix based on itinerary count.
export async function nextTripId(): Promise<string> {
  const brand = await getBrand();
  const prefix = brand.tripIdPrefix || "RLH";
  // Compose from the count of all itineraries; pad to 7 digits like WFT-3705416.
  const count = await prisma.itinerary.count();
  // Mix in a small year-based base so IDs don't reset across years.
  const yearBase = (new Date().getFullYear() % 100) * 100000;
  const suffix = String(yearBase + count + 1).padStart(7, "0");
  return `${prefix}-${suffix}`;
}
