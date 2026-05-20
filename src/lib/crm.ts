export const LEAD_STAGES = [
  "new_inquiry",
  "qualified",
  "itinerary_shared",
  "quotation_sent",
  "negotiation",
  "booking_confirmed",
  "trip_completed",
  "post_trip_followup",
  "lost",
  "cold",
] as const;

export type LeadStage = (typeof LEAD_STAGES)[number];

export const STAGE_LABEL: Record<string, string> = {
  new_inquiry: "New Inquiry",
  qualified: "Qualified",
  itinerary_shared: "Itinerary Shared",
  quotation_sent: "Quotation Sent",
  negotiation: "Negotiation",
  booking_confirmed: "Booking Confirmed",
  trip_completed: "Trip Completed",
  post_trip_followup: "Post-Trip Follow-up",
  lost: "Lost",
  cold: "Cold",
};

export function stageColor(stage: string): "gray" | "blue" | "amber" | "green" | "red" {
  if (stage === "booking_confirmed" || stage === "trip_completed") return "green";
  if (stage === "lost" || stage === "cold") return "red";
  if (stage === "negotiation" || stage === "quotation_sent") return "amber";
  if (stage === "new_inquiry") return "gray";
  return "blue";
}

export const LEAD_SOURCES = [
  "manual",
  "website",
  "whatsapp",
  "email",
  "import",
  "referral",
] as const;

export const LOST_REASONS = [
  "price",
  "timing",
  "competitor",
  "not_responsive",
  "destination_change",
];
