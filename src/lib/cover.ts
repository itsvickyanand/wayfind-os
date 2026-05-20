// Deterministic cover-art generator. Produces a CSS gradient + initials
// for any string (destination name, itinerary title, etc.) so visuals stay
// consistent across screens without needing real imagery.

function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

const PALETTES: { from: string; via: string; to: string }[] = [
  { from: "#1f3b4d", via: "#3f7d6e", to: "#b8893b" }, // teal / desert
  { from: "#3b2a4f", via: "#8a3a6b", to: "#c8102e" }, // dusk
  { from: "#1f2937", via: "#5b6bbf", to: "#b8893b" }, // alpine
  { from: "#0e3a3a", via: "#4d8a7c", to: "#e6c684" }, // tropical
  { from: "#2b1f15", via: "#9e4a2a", to: "#d9b25e" }, // safari
  { from: "#1a2330", via: "#3d5a80", to: "#ee6c4d" }, // coastal
  { from: "#2d1b3a", via: "#a05fa0", to: "#f4a261" }, // sunset
  { from: "#1a3a2e", via: "#5b8a3a", to: "#d9b25e" }, // valley
];

export function cover(key: string, imageUrl?: string | null) {
  const p = PALETTES[hash(key) % PALETTES.length];
  const initials = key
    .split(/\s+/)
    .map((w) => w[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
  const fallback = `linear-gradient(135deg, ${p.from} 0%, ${p.via} 55%, ${p.to} 100%)`;

  if (imageUrl) {
    return {
      initials,
      style: {
        backgroundImage: `linear-gradient(135deg, rgba(20,17,15,0.55) 0%, rgba(20,17,15,0.20) 55%, rgba(20,17,15,0.55) 100%), url("${imageUrl}")`,
        backgroundSize: "cover",
        backgroundPosition: "center",
      } as React.CSSProperties,
      overlay: {
        backgroundImage:
          "radial-gradient(120% 80% at 30% 20%, rgba(255,255,255,0.10) 0%, transparent 55%)",
      } as React.CSSProperties,
    };
  }

  return {
    initials,
    style: { backgroundImage: fallback } as React.CSSProperties,
    overlay: {
      backgroundImage:
        "radial-gradient(120% 80% at 30% 20%, rgba(255,255,255,0.18) 0%, transparent 55%), radial-gradient(circle at 1px 1px, rgba(255,255,255,0.18) 1px, transparent 0)",
      backgroundSize: "auto, 14px 14px",
    } as React.CSSProperties,
  };
}
