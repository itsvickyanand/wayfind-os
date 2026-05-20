"use client";

export function PrintButton() {
  return (
    <button
      onClick={() => window.print()}
      className="rounded-md bg-[#c8102e] px-4 py-2 text-sm font-medium text-white print:hidden"
    >
      Print / Save as PDF
    </button>
  );
}
