export type FieldType =
  | "text"
  | "number"
  | "textarea"
  | "boolean"
  | "select"
  | "destination"
  | "date";

export type MasterField = {
  name: string;
  label: string;
  type: FieldType;
  required?: boolean;
  options?: string[];
  step?: string;
  listed?: boolean; // shown in the table
};

export type MasterConfig = {
  slug: string;
  model: string; // Prisma model accessor (camelCase)
  label: string;
  singular: string;
  fields: MasterField[];
};

const STATUS: MasterField = {
  name: "status",
  label: "Status",
  type: "select",
  options: ["active", "inactive"],
  listed: true,
};

export const MASTERS: Record<string, MasterConfig> = {
  destinations: {
    slug: "destinations",
    model: "destination",
    label: "Destinations",
    singular: "Destination",
    fields: [
      { name: "name", label: "Name", type: "text", required: true, listed: true },
      { name: "country", label: "Country", type: "text", required: true, listed: true },
      { name: "region", label: "Region", type: "text", listed: true },
      { name: "type", label: "Type", type: "select", options: ["domestic", "international"], listed: true },
      { name: "visaRequired", label: "Visa Required", type: "boolean" },
      { name: "bestSeason", label: "Best Season", type: "text" },
      { name: "coverUrl", label: "Cover Image URL", type: "text" },
      { name: "description", label: "Description", type: "textarea" },
      STATUS,
    ],
  },
  hotels: {
    slug: "hotels",
    model: "hotel",
    label: "Hotels & Stays",
    singular: "Hotel",
    fields: [
      { name: "name", label: "Name", type: "text", required: true, listed: true },
      { name: "destinationId", label: "Destination", type: "destination", required: true, listed: true },
      { name: "starRating", label: "Star Rating", type: "number", listed: true },
      { name: "rackRate", label: "Rack Rate (INR)", type: "number", step: "0.01", listed: true },
      { name: "contractedRate", label: "Contracted Rate (INR)", type: "number", step: "0.01", listed: true },
      { name: "mealPlanOptions", label: "Meal Plan Options", type: "text" },
      { name: "amenities", label: "Amenities", type: "textarea" },
      { name: "cancellationPolicy", label: "Cancellation Policy", type: "textarea" },
      STATUS,
    ],
  },
  activities: {
    slug: "activities",
    model: "activity",
    label: "Activities & Experiences",
    singular: "Activity",
    fields: [
      { name: "name", label: "Name", type: "text", required: true, listed: true },
      { name: "destinationId", label: "Destination", type: "destination", required: true, listed: true },
      { name: "category", label: "Category", type: "select", options: ["adventure", "cultural", "leisure", "wellness"], listed: true },
      { name: "duration", label: "Duration", type: "text" },
      { name: "priceAdult", label: "Price / Adult", type: "number", step: "0.01", listed: true },
      { name: "priceChild", label: "Price / Child", type: "number", step: "0.01" },
      { name: "priceInfant", label: "Price / Infant", type: "number", step: "0.01" },
      { name: "description", label: "Description", type: "textarea" },
      STATUS,
    ],
  },
  transport: {
    slug: "transport",
    model: "transport",
    label: "Transport",
    singular: "Transport Option",
    fields: [
      { name: "type", label: "Type", type: "select", options: ["flight", "train", "bus", "car", "ferry"], required: true, listed: true },
      { name: "origin", label: "Origin", type: "text", required: true, listed: true },
      { name: "destination", label: "Destination", type: "text", required: true, listed: true },
      { name: "serviceClass", label: "Service Class", type: "text" },
      { name: "estimatedCost", label: "Estimated Cost (INR)", type: "number", step: "0.01", listed: true },
      { name: "vendor", label: "Vendor", type: "text" },
      { name: "duration", label: "Duration", type: "text" },
      STATUS,
    ],
  },
  "meal-plans": {
    slug: "meal-plans",
    model: "mealPlan",
    label: "Meal Plans",
    singular: "Meal Plan",
    fields: [
      { name: "type", label: "Type", type: "select", options: ["breakfast", "half-board", "full-board", "all-inclusive"], required: true, listed: true },
      { name: "perPersonCost", label: "Per Person Cost (INR)", type: "number", step: "0.01", required: true, listed: true },
      { name: "applicableTo", label: "Applicable To", type: "text", listed: true },
      STATUS,
    ],
  },
  visa: {
    slug: "visa",
    model: "visaService",
    label: "Visa Services",
    singular: "Visa Service",
    fields: [
      { name: "country", label: "Country", type: "text", required: true, listed: true },
      { name: "visaType", label: "Visa Type", type: "text", required: true, listed: true },
      { name: "processingTime", label: "Processing Time", type: "text", listed: true },
      { name: "cost", label: "Cost (INR)", type: "number", step: "0.01", listed: true },
      { name: "documents", label: "Documents Required", type: "textarea" },
      { name: "notes", label: "Notes", type: "textarea" },
      STATUS,
    ],
  },
  markup: {
    slug: "markup",
    model: "markupRule",
    label: "Markup & Pricing Rules",
    singular: "Pricing Rule",
    fields: [
      { name: "name", label: "Name", type: "text", required: true, listed: true },
      { name: "category", label: "Category", type: "text", listed: true },
      { name: "markupPercent", label: "Markup %", type: "number", step: "0.01", required: true, listed: true },
      { name: "seasonalMultiplier", label: "Seasonal Multiplier", type: "number", step: "0.01" },
      { name: "gstRate", label: "GST %", type: "number", step: "0.01", listed: true },
      STATUS,
    ],
  },
  "doc-templates": {
    slug: "doc-templates",
    model: "documentTemplate",
    label: "Document Templates",
    singular: "Template",
    fields: [
      { name: "name", label: "Name", type: "text", required: true, listed: true },
      { name: "type", label: "Type", type: "select", options: ["proposal", "voucher", "invoice", "itinerary"], listed: true },
      { name: "format", label: "Format", type: "text" },
      { name: "body", label: "Body (use {{placeholders}})", type: "textarea" },
      STATUS,
    ],
  },
  "travel-seasons": {
    slug: "travel-seasons",
    model: "travelSeason",
    label: "Travel Seasons",
    singular: "Season",
    fields: [
      { name: "name", label: "Name", type: "text", required: true, listed: true },
      { name: "destinationId", label: "Destination", type: "destination", required: true, listed: true },
      { name: "startDate", label: "Start Date", type: "date", required: true, listed: true },
      { name: "endDate", label: "End Date", type: "date", required: true, listed: true },
      { name: "multiplier", label: "Multiplier (e.g. 1.25)", type: "number", step: "0.01", required: true, listed: true },
      { name: "demandLevel", label: "Demand Level", type: "select", options: ["low", "medium", "high"], listed: true },
    ],
  },
  vendors: {
    slug: "vendors",
    model: "vendor",
    label: "Vendor / Supplier Registry",
    singular: "Vendor",
    fields: [
      { name: "name", label: "Name", type: "text", required: true, listed: true },
      { name: "type", label: "Type", type: "select", options: ["hotel", "transport", "activity"], listed: true },
      { name: "contact", label: "Contact", type: "text", listed: true },
      { name: "contractTerms", label: "Contract Terms", type: "textarea" },
      { name: "commission", label: "Commission %", type: "number", step: "0.01", listed: true },
      { name: "rating", label: "Rating (0-5)", type: "number", step: "0.1" },
      STATUS,
    ],
  },
};

export function getMaster(slug: string): MasterConfig | undefined {
  return MASTERS[slug];
}
