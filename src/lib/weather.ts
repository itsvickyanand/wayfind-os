/**
 * Weather forecasts via Open-Meteo (free, no API key required).
 *
 * Open-Meteo serves up to 16 days of daily forecast per call. For trip
 * planning we hit /v1/forecast with start_date/end_date covering the trip
 * window and ask for: temp max/min, precipitation_sum, weather_code,
 * wind_speed_max. The advisory string is generated client-side from the
 * weather code so the AI doesn't need to make a separate call per day.
 *
 * Coordinates are hardcoded for the 8 seeded destinations. To extend:
 * either add a row to DESTINATION_COORDS below or (preferable long-term)
 * add lat/lon columns to the Destination model and read from there.
 */

// One-line lookup: destination name (case-insensitive, trimmed) → [lat, lon]
const DESTINATION_COORDS: Record<string, [number, number]> = {
  bali: [-8.4095, 115.1889], // Ubud-ish centre — fine for daily-resolution forecast
  andaman: [11.6234, 92.7265], // Port Blair
  goa: [15.2993, 74.124],
  kerala: [9.9312, 76.2673], // Kochi
  rajasthan: [26.9124, 75.7873], // Jaipur
  maldives: [3.2028, 73.2207],
  thailand: [13.7563, 100.5018], // Bangkok
  dubai: [25.2048, 55.2708],
};

export type DailyForecast = {
  date: string; // YYYY-MM-DD (local at destination)
  tempMaxC: number | null;
  tempMinC: number | null;
  precipMm: number | null;
  weatherCode: number | null;
  windKph: number | null;
  /** Human-readable summary derived from the WMO code. */
  summary: string;
  /** Operational/curator note: what the client should plan around. */
  advisory: string;
  /** Iconographic tag the UI can use to pick an emoji or SVG. */
  icon:
    | "sun"
    | "cloud"
    | "rain"
    | "storm"
    | "fog"
    | "snow"
    | "windy"
    | "unknown";
};

export function coordsFor(name: string): [number, number] | null {
  const key = name.toLowerCase().trim();
  for (const k of Object.keys(DESTINATION_COORDS)) {
    if (key.includes(k)) return DESTINATION_COORDS[k];
  }
  return null;
}

// WMO Weather interpretation codes (https://open-meteo.com/en/docs)
function describeCode(code: number | null): {
  summary: string;
  icon: DailyForecast["icon"];
} {
  if (code === null) return { summary: "Forecast unavailable", icon: "unknown" };
  if (code === 0) return { summary: "Clear sky", icon: "sun" };
  if (code <= 3) return { summary: "Partly cloudy", icon: "cloud" };
  if (code === 45 || code === 48) return { summary: "Foggy", icon: "fog" };
  if (code >= 51 && code <= 57) return { summary: "Drizzle", icon: "rain" };
  if (code >= 61 && code <= 67) return { summary: "Rain", icon: "rain" };
  if (code >= 71 && code <= 77) return { summary: "Snow", icon: "snow" };
  if (code >= 80 && code <= 82) return { summary: "Rain showers", icon: "rain" };
  if (code >= 85 && code <= 86) return { summary: "Snow showers", icon: "snow" };
  if (code >= 95) return { summary: "Thunderstorm", icon: "storm" };
  return { summary: "Mixed conditions", icon: "cloud" };
}

function makeAdvisory(d: {
  tempMaxC: number | null;
  precipMm: number | null;
  windKph: number | null;
  icon: DailyForecast["icon"];
}): string {
  const tips: string[] = [];
  if (d.icon === "rain")
    tips.push("Carry a light raincoat; outdoor plans best in the morning.");
  if (d.icon === "storm")
    tips.push(
      "Thunderstorms expected — keep beach/boat plans flexible; reschedule open-water activities if possible.",
    );
  if (d.icon === "fog")
    tips.push("Visibility will be low at sunrise; postpone scenic drives.");
  if (d.icon === "snow") tips.push("Snow on the ground — layered warm wear.");
  if (d.tempMaxC !== null && d.tempMaxC >= 34)
    tips.push(
      "Mid-day heat above 34°C — pace outdoor activities for early morning or late afternoon.",
    );
  if (d.tempMaxC !== null && d.tempMaxC <= 12)
    tips.push("Cool day — fleece + warmer layers recommended.");
  if (d.precipMm !== null && d.precipMm >= 20)
    tips.push("Heavy rain (≥20mm); ferries may be affected — check ops 2h before.");
  if (d.windKph !== null && d.windKph >= 40)
    tips.push("Strong winds — beach umbrellas and small watercraft impacted.");
  if (tips.length === 0) tips.push("Comfortable conditions — proceed as planned.");
  return tips.join(" ");
}

/**
 * Fetch daily forecast for a destination across one or more dates.
 * Returns null on any failure (network, no coords, out-of-range dates).
 * Caller should render whatever it can and tolerate missing data.
 */
export async function forecastForDates(
  destinationName: string,
  dates: Date[],
): Promise<DailyForecast[] | null> {
  if (dates.length === 0) return null;
  const coords = coordsFor(destinationName);
  if (!coords) return null;

  const sorted = [...dates].sort((a, b) => a.getTime() - b.getTime());
  const start = sorted[0];
  const end = sorted[sorted.length - 1];

  // Open-Meteo forecast horizon: 16 days. If start is past 16 days out the
  // API still responds but with seasonal climatology values rather than
  // weather. If start is in the past, also returns nothing useful.
  const now = Date.now();
  if (end.getTime() - now > 16 * 24 * 60 * 60 * 1000) return null;
  if (start.getTime() + 24 * 60 * 60 * 1000 < now) return null;

  const fmt = (d: Date) => d.toISOString().slice(0, 10);
  const url = new URL("https://api.open-meteo.com/v1/forecast");
  url.searchParams.set("latitude", String(coords[0]));
  url.searchParams.set("longitude", String(coords[1]));
  url.searchParams.set(
    "daily",
    "temperature_2m_max,temperature_2m_min,precipitation_sum,weather_code,wind_speed_10m_max",
  );
  url.searchParams.set("timezone", "auto");
  url.searchParams.set("start_date", fmt(start));
  url.searchParams.set("end_date", fmt(end));
  url.searchParams.set("wind_speed_unit", "kmh");

  try {
    const res = await fetch(url.toString(), {
      // 5-minute cache: same destination + date range called within the
      // same render cycle (e.g. a page refresh storm) won't re-fetch.
      next: { revalidate: 300 },
    });
    if (!res.ok) return null;
    const json = (await res.json()) as {
      daily?: {
        time?: string[];
        temperature_2m_max?: (number | null)[];
        temperature_2m_min?: (number | null)[];
        precipitation_sum?: (number | null)[];
        weather_code?: (number | null)[];
        wind_speed_10m_max?: (number | null)[];
      };
    };
    const d = json.daily;
    if (!d?.time) return null;
    return d.time.map((date, i): DailyForecast => {
      const code = d.weather_code?.[i] ?? null;
      const { summary, icon } = describeCode(code);
      const tempMaxC = d.temperature_2m_max?.[i] ?? null;
      const tempMinC = d.temperature_2m_min?.[i] ?? null;
      const precipMm = d.precipitation_sum?.[i] ?? null;
      const windKph = d.wind_speed_10m_max?.[i] ?? null;
      const advisory = makeAdvisory({ tempMaxC, precipMm, windKph, icon });
      return {
        date,
        tempMaxC,
        tempMinC,
        precipMm,
        weatherCode: code,
        windKph,
        summary,
        advisory,
        icon,
      };
    });
  } catch (e) {
    console.warn("[weather] fetch failed:", e);
    return null;
  }
}

/**
 * Convenience: build the date list from an itinerary's departureDate + day count.
 * Day 1 = departureDate, Day N = departureDate + (N-1) days.
 */
export function tripDates(
  departureDate: Date | null | undefined,
  dayCount: number,
): Date[] {
  if (!departureDate) return [];
  return Array.from({ length: dayCount }, (_, i) => {
    const d = new Date(departureDate);
    d.setDate(d.getDate() + i);
    return d;
  });
}
