import type { DailyForecast } from "@/lib/weather";

function weatherEmoji(icon: DailyForecast["icon"]) {
  switch (icon) {
    case "sun":
      return "☀️";
    case "cloud":
      return "⛅";
    case "rain":
      return "🌧️";
    case "storm":
      return "⛈️";
    case "fog":
      return "🌫️";
    case "snow":
      return "❄️";
    case "windy":
      return "💨";
    default:
      return "🌤️";
  }
}

/**
 * Compact per-day weather block. Shared by the client portal and the
 * staff itinerary detail page. Server Component — no hooks.
 */
export function WeatherStrip({ forecast }: { forecast: DailyForecast }) {
  const max = forecast.tempMaxC !== null ? Math.round(forecast.tempMaxC) : null;
  const min = forecast.tempMinC !== null ? Math.round(forecast.tempMinC) : null;
  return (
    <div className="flex flex-wrap items-start gap-4 rounded-2xl border border-line bg-background/40 px-5 py-4 text-sm">
      <div className="text-2xl leading-none">{weatherEmoji(forecast.icon)}</div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span className="font-medium text-foreground">
            {forecast.summary}
          </span>
          {max !== null && (
            <span className="text-muted">
              {min !== null ? `${min}° / ${max}°C` : `${max}°C`}
            </span>
          )}
          {forecast.precipMm !== null && forecast.precipMm > 1 && (
            <span className="text-muted">
              {forecast.precipMm.toFixed(1)} mm rain
            </span>
          )}
          {forecast.windKph !== null && forecast.windKph >= 25 && (
            <span className="text-muted">
              {Math.round(forecast.windKph)} km/h wind
            </span>
          )}
        </div>
        <p className="mt-1 text-xs text-muted">{forecast.advisory}</p>
      </div>
    </div>
  );
}

/**
 * Compact "set a departure date" empty-state shown on the staff page
 * when the itinerary has no departureDate. Encourages curators to set
 * a date so the weather forecast becomes available.
 */
export function WeatherEmptyState() {
  return (
    <div className="rounded-2xl border border-dashed border-line bg-background/30 px-5 py-3 text-xs text-muted">
      <span className="font-medium text-foreground">Weather forecast:</span>{" "}
      set a departure date below to fetch a per-day forecast from
      Open-Meteo (covers up to 16 days out).
    </div>
  );
}
