import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Wayfind Trips | Guided Discovery",
  description:
    "Guided discovery and premium travel experiences tailored to your curiosity.",
};

export default function WayfindTripsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      {/* Material Symbols icon font — loaded only on this route. The
          `no-page-custom-font` lint rule is a Pages-router carry-over; in
          App Router, React 19 hoists this <link> correctly. */}
      {/* eslint-disable-next-line @next/next/no-page-custom-font */}
      <link
        rel="stylesheet"
        href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@24,400,0..1,0&display=swap"
      />
      <div
        className="bg-wf-surface text-wf-on-surface overflow-x-hidden"
        style={{ fontFamily: "var(--font-wf-sans)" }}
      >
        {children}
      </div>
    </>
  );
}
