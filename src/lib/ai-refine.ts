/**
 * Per-section AI refinement for the client portal.
 *
 * The client clicks "AI Suggest" next to flights / restaurants / external
 * vendors and optionally types a guiding instruction ("vegetarian only",
 * "earlier red-eye", "more local"). We pass the full itinerary context
 * plus the user's instruction to Claude and ask for replacement suggestions
 * for the chosen section. Results are returned to the client and shown
 * inline; nothing is persisted by default (the curator can fold them in
 * via the existing edit flow).
 *
 * Why Haiku: this is a small structured-output task with a moderate-sized
 * input (the itinerary). Haiku 4.5 runs in 5-15s and keeps the portal
 * responsive even on flaky mobile networks.
 */
import Anthropic from "@anthropic-ai/sdk";
import { getAnthropicKey } from "@/lib/settings";

export type RefineSection = "flights" | "restaurants" | "externals";

export type RefinedFlight = {
  leg: string;
  carrier: string;
  flightNumber: string;
  depart: string;
  arrive: string;
  durationHrs?: number;
  note?: string;
};

export type RefinedRestaurant = {
  name: string;
  subArea?: string;
  cuisine: string;
  why: string;
  reservationNote?: string;
};

export type RefinedExternal = {
  type: string;
  name: string;
  subArea?: string;
  why: string;
};

export type RefineResult =
  | { ok: true; section: "flights"; items: RefinedFlight[]; note: string }
  | { ok: true; section: "restaurants"; items: RefinedRestaurant[]; note: string }
  | { ok: true; section: "externals"; items: RefinedExternal[]; note: string }
  | { ok: false; reason: string };

const TOOL_SCHEMAS: Record<RefineSection, Anthropic.Tool> = {
  flights: {
    name: "emit_flights",
    description: "Return refined flight suggestions for the trip legs.",
    input_schema: {
      type: "object",
      properties: {
        items: {
          type: "array",
          items: {
            type: "object",
            properties: {
              leg: { type: "string" },
              carrier: { type: "string" },
              flightNumber: { type: "string" },
              depart: { type: "string", description: "Local HH:MM" },
              arrive: { type: "string", description: "Local HH:MM" },
              durationHrs: { type: "number" },
              note: { type: "string" },
            },
            required: ["leg", "carrier", "flightNumber", "depart", "arrive"],
          },
        },
        note: {
          type: "string",
          description:
            "One-sentence summary of why these picks suit the client (or what trade-offs they make).",
        },
      },
      required: ["items", "note"],
    },
  },
  restaurants: {
    name: "emit_restaurants",
    description: "Return refined restaurant recommendations.",
    input_schema: {
      type: "object",
      properties: {
        items: {
          type: "array",
          items: {
            type: "object",
            properties: {
              name: { type: "string" },
              subArea: { type: "string" },
              cuisine: { type: "string" },
              why: { type: "string" },
              reservationNote: { type: "string" },
            },
            required: ["name", "cuisine", "why"],
          },
        },
        note: { type: "string" },
      },
      required: ["items", "note"],
    },
  },
  externals: {
    name: "emit_externals",
    description:
      "Return refined external-vendor suggestions (photographer, chef, sound healer, butler, sommelier, etc.).",
    input_schema: {
      type: "object",
      properties: {
        items: {
          type: "array",
          items: {
            type: "object",
            properties: {
              type: { type: "string" },
              name: { type: "string" },
              subArea: { type: "string" },
              why: { type: "string" },
            },
            required: ["type", "name", "why"],
          },
        },
        note: { type: "string" },
      },
      required: ["items", "note"],
    },
  },
};

const SECTION_GUIDANCE: Record<RefineSection, string> = {
  flights:
    "You are refining flight recommendations for an itinerary. Output 2-4 real-world realistic options (carrier + flight number + local depart/arrive times). For Bali ex-India: Vistara, Garuda, AirAsia, Singapore Airlines via SIN. For Andaman ex-India: IndiGo, Vistara, SpiceJet via Port Blair (IXZ). Honour the user's instruction.",
  restaurants:
    "You are refining restaurant recommendations for the given day(s). Use real, named venues appropriate to that subArea. Honour dietary restrictions surfaced in traveller context. Include reservation notes when relevant.",
  externals:
    "You are refining external-vendor recommendations (photographer / in-villa chef / sound healer / butler / sommelier / yacht skipper / helicopter pilot / florist). Name real local operators when you can. Only include vendors that genuinely lift the experience.",
};

export async function refineSuggestion(opts: {
  section: RefineSection;
  itineraryContext: Record<string, unknown>;
  userInstruction?: string;
  dayNumber?: number;
}): Promise<RefineResult> {
  const apiKey = await getAnthropicKey();
  if (!apiKey)
    return {
      ok: false,
      reason: "Anthropic API key is not configured on this WayFind workspace.",
    };
  try {
    const client = new Anthropic({ apiKey, timeout: 60_000, maxRetries: 0 });
    const tool = TOOL_SCHEMAS[opts.section];
    const guidance = SECTION_GUIDANCE[opts.section];

    const userText = [
      `Itinerary context (read fully before recommending):`,
      JSON.stringify(opts.itineraryContext),
      "",
      opts.dayNumber
        ? `Section to refine: ${opts.section} for day ${opts.dayNumber}.`
        : `Section to refine: ${opts.section} (whole-trip).`,
      opts.userInstruction
        ? `Client's instruction: "${opts.userInstruction}"`
        : "Client did not type a specific instruction — propose alternatives that improve on the current picks.",
    ].join("\n");

    const res = await client.messages.create({
      model: "claude-haiku-4-5-20251001",
      max_tokens: 2048,
      system: `${guidance}\n\nAlways emit the tool call. Be concise. No marketing speak.`,
      tools: [tool],
      tool_choice: { type: "tool", name: tool.name },
      messages: [{ role: "user", content: userText }],
    });
    const tu = res.content.find((c) => c.type === "tool_use");
    if (!tu || tu.type !== "tool_use") {
      return { ok: false, reason: "AI did not return structured suggestions." };
    }
    const input = tu.input as { items?: unknown[]; note?: unknown };
    const items = Array.isArray(input.items) ? input.items : [];
    const note = typeof input.note === "string" ? input.note : "";
    if (opts.section === "flights") {
      return { ok: true, section: "flights", items: items as RefinedFlight[], note };
    }
    if (opts.section === "restaurants") {
      return {
        ok: true,
        section: "restaurants",
        items: items as RefinedRestaurant[],
        note,
      };
    }
    return { ok: true, section: "externals", items: items as RefinedExternal[], note };
  } catch (e) {
    const message = e instanceof Error ? e.message : "Unknown refinement error";
    return { ok: false, reason: message };
  }
}
