"use client";

import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

// Cinematic image gallery. Crossfades between images on a slow loop, lets the
// client step through manually, and stretches to fill its container.
export function CinematicGallery({
  images,
  alt,
  className,
  rounded = "rounded-2xl",
  autoMs = 6500,
  showControls = true,
}: {
  images: string[];
  alt: string;
  className?: string;
  rounded?: string;
  autoMs?: number;
  showControls?: boolean;
}) {
  const [idx, setIdx] = useState(0);
  const safeImages = images.length > 0 ? images : [""];

  useEffect(() => {
    if (safeImages.length <= 1 || autoMs <= 0) return;
    const t = setInterval(() => {
      setIdx((i) => (i + 1) % safeImages.length);
    }, autoMs);
    return () => clearInterval(t);
  }, [safeImages.length, autoMs]);

  return (
    <div
      className={`relative overflow-hidden ${rounded} ${className ?? ""}`}
    >
      {safeImages.map((src, i) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={i}
          src={src}
          alt={alt}
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-[1400ms] ease-in-out ${
            i === idx ? "opacity-100" : "opacity-0"
          }`}
          style={{
            transform: i === idx ? "scale(1.06)" : "scale(1.02)",
            transition:
              "opacity 1400ms ease-in-out, transform 8000ms ease-out",
          }}
        />
      ))}
      {/* Subtle dark gradient at the bottom for text contrast */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "linear-gradient(180deg, transparent 35%, rgba(20,17,15,0.55) 100%)",
        }}
      />

      {showControls && safeImages.length > 1 && (
        <>
          <button
            aria-label="Previous image"
            onClick={() =>
              setIdx((i) => (i - 1 + safeImages.length) % safeImages.length)
            }
            className="absolute left-3 top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/30 text-white opacity-0 backdrop-blur transition-opacity hover:bg-black/45 group-hover:opacity-100"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            aria-label="Next image"
            onClick={() => setIdx((i) => (i + 1) % safeImages.length)}
            className="absolute right-3 top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/30 text-white opacity-0 backdrop-blur transition-opacity hover:bg-black/45 group-hover:opacity-100"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          <div className="absolute bottom-3 left-1/2 z-10 flex -translate-x-1/2 gap-1.5">
            {safeImages.map((_, i) => (
              <button
                key={i}
                aria-label={`Image ${i + 1}`}
                onClick={() => setIdx(i)}
                className={`h-1 w-6 rounded-full transition-colors ${
                  i === idx ? "bg-white" : "bg-white/35"
                }`}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

// A small grid of thumbnails for hotel galleries.
export function ThumbnailStrip({
  images,
  alt,
}: {
  images: string[];
  alt: string;
}) {
  const safe = images.filter(Boolean);
  if (safe.length === 0) return null;
  return (
    <div className="grid grid-cols-3 gap-2">
      {safe.slice(0, 3).map((src, i) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={i}
          src={src}
          alt={`${alt} — ${i + 1}`}
          className="h-24 w-full rounded-lg object-cover"
        />
      ))}
    </div>
  );
}
