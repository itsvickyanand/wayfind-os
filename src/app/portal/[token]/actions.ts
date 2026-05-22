"use server";

import { revalidatePath } from "next/cache";
import { writeFile, mkdir } from "fs/promises";
import path from "path";
import { randomBytes } from "crypto";
import { prisma } from "@/lib/prisma";
import { verifyOtp, getPortalLeadId, tokenLeadId } from "@/lib/portal";
import { notify } from "@/lib/notify";
import { recomputeClientLoyalty } from "@/lib/loyalty";
import {
  createEnvelopeForItinerary,
  recipientView,
  DocuSignNotConfiguredError,
  DocuSignConsentRequiredError,
} from "@/lib/docusign";
import { getSetting, SETTING_KEYS } from "@/lib/settings";

async function authLead(token: string): Promise<string> {
  const cookieLead = await getPortalLeadId();
  const tokLead = await tokenLeadId(token);
  if (!cookieLead || !tokLead || cookieLead !== tokLead) {
    throw new Error("Portal session invalid");
  }
  return cookieLead;
}

export async function verifyOtpAction(token: string, formData: FormData) {
  const otp = String(formData.get("otp") || "");
  const ok = await verifyOtp(token, otp);
  revalidatePath(`/portal/${token}`);
  if (!ok) return "Incorrect or expired code. Please try again.";
}

type ChangePayload = {
  changeType: string;
  details: Record<string, unknown>;
  priceDelta: number;
};

export async function submitChangeRequests(
  token: string,
  itineraryId: string,
  payloadJson: string,
) {
  const leadId = await authLead(token);
  let changes: ChangePayload[] = [];
  try {
    changes = JSON.parse(payloadJson);
  } catch {
    return;
  }
  if (changes.length === 0) return;

  for (const c of changes) {
    await prisma.changeRequest.create({
      data: {
        itineraryId,
        clientId: leadId,
        changeType: c.changeType,
        details: JSON.stringify(c.details),
        priceDelta: c.priceDelta ?? 0,
        status: "pending",
      },
    });
  }
  await prisma.portalMessage.create({
    data: {
      leadId,
      sender: "client",
      body: `Submitted ${changes.length} change request(s) for review.`,
    },
  });
  const lead = await prisma.lead.update({
    where: { id: leadId },
    data: { stage: "negotiation" },
  });
  if (lead.ownerId) {
    await notify(
      [lead.ownerId],
      "portal.change_request",
      `${lead.contactName} submitted ${changes.length} change request(s)`,
      `/crm/leads/${leadId}`,
    );
  }
  revalidatePath(`/portal/${token}`);
}

export async function approveItinerary(token: string, itineraryId: string) {
  const leadId = await authLead(token);

  await prisma.itinerary.update({
    where: { id: itineraryId },
    data: { status: "approved" },
  });
  const quote = await prisma.quotation.findFirst({
    where: { itineraryId },
    orderBy: { createdAt: "desc" },
  });
  if (quote) {
    await prisma.quotation.update({
      where: { id: quote.id },
      data: { status: "accepted" },
    });
  }
  const existing = await prisma.booking.findFirst({ where: { leadId } });
  const lead = await prisma.lead.findUnique({ where: { id: leadId } });
  if (!existing) {
    await prisma.booking.create({
      data: {
        leadId,
        clientId: lead?.clientId ?? null,
        quotationId: quote?.id ?? null,
        status: "confirmed",
        checklist: JSON.stringify({
          visa: false,
          insurance: false,
          hotels: false,
          transport: false,
        }),
      },
    });
  }
  if (lead?.clientId) await recomputeClientLoyalty(lead.clientId);
  const apprLead = await prisma.lead.update({
    where: { id: leadId },
    data: { stage: "booking_confirmed" },
  });
  if (apprLead.ownerId) {
    await notify(
      [apprLead.ownerId],
      "portal.approved",
      `${apprLead.contactName} approved the itinerary — trip confirmed`,
      `/crm/leads/${leadId}`,
    );
  }
  await prisma.portalMessage.create({
    data: {
      leadId,
      sender: "client",
      body: "Itinerary approved digitally by the client.",
    },
  });
  revalidatePath(`/portal/${token}`);
}

export type AuthorizeAndSignResult =
  | { ok: true; signingUrl: string; envelopeId: string }
  | { ok: false; reason: "not_configured" | "consent_required" | "error"; message: string; consentUrl?: string };

// Portal "Authorize & Sign" — renders the itinerary PDF, pushes it into a
// DocuSign envelope (embedded signing, clientUserId = leadId), and returns
// the recipient-view URL the portal iframes. Itinerary status moves to
// `approved` only when the DocuSign return route confirms completion.
export async function requestAuthorizeAndSign(
  token: string,
  itineraryId: string,
): Promise<AuthorizeAndSignResult> {
  const leadId = await authLead(token);
  const lead = await prisma.lead.findUnique({ where: { id: leadId } });
  if (!lead) return { ok: false, reason: "error", message: "Lead not found" };
  if (!lead.email) {
    return {
      ok: false,
      reason: "error",
      message: "We need an email on file for the lead before sending a signature request.",
    };
  }
  const itinerary = await prisma.itinerary.findFirst({
    where: { id: itineraryId, leadId },
  });
  if (!itinerary) {
    return { ok: false, reason: "error", message: "Itinerary not found" };
  }

  // Render the WayFind-style itinerary PDF in-process. Direct invocation
  // beats the previous self-HTTP-fetch approach — Vercel functions calling
  // back into their own deployment URL frequently throw "fetch failed" with
  // no useful diagnostic.
  let pdfBuffer: Buffer;
  let fileName: string;
  try {
    const { renderItineraryPdfBuffer } = await import(
      "@/lib/itinerary-pdf-renderer"
    );
    const rendered = await renderItineraryPdfBuffer(itineraryId);
    pdfBuffer = rendered.buffer;
    fileName = rendered.fileName;
  } catch (e) {
    console.error("[requestAuthorizeAndSign] PDF render failed:", e);
    return {
      ok: false,
      reason: "error",
      message: `Could not render itinerary PDF: ${e instanceof Error ? e.message : "unknown"}`,
    };
  }

  const signerName = lead.contactName;

  try {
    const env = await createEnvelopeForItinerary({
      pdf: pdfBuffer,
      pdfFileName: fileName,
      emailSubject: `Authorise & sign your journey · ${itinerary.title ?? "Itinerary"}`,
      emailBody:
        "Your private journey has been prepared. Please review and sign to confirm. Once signed, we begin booking confirmations immediately.",
      signer: {
        email: lead.email,
        name: signerName,
        clientUserId: leadId, // embedded signing
      },
    });

    // Persist the envelope so we can correlate the return callback.
    await prisma.signingEnvelope.create({
      data: {
        leadId,
        itineraryId,
        provider: "docusign",
        envelopeId: env.envelopeId,
        status: env.status,
        signerEmail: lead.email,
        signerName,
        sentAt: new Date(),
      },
    });

    // Return URL — DocuSign will redirect here after sign / decline / etc.
    const publicUrl =
      (await getSetting(SETTING_KEYS.publicUrl)) ||
      process.env.PUBLIC_URL ||
      "http://localhost:3000";
    const returnUrl = `${publicUrl.replace(/\/+$/, "")}/api/portal/docusign/return?envelopeId=${encodeURIComponent(env.envelopeId)}&token=${encodeURIComponent(token)}&itineraryId=${encodeURIComponent(itineraryId)}`;

    const view = await recipientView({
      envelopeId: env.envelopeId,
      signer: { email: lead.email, name: signerName, clientUserId: leadId },
      returnUrl,
    });
    await prisma.portalMessage.create({
      data: {
        leadId,
        sender: "client",
        body: "Started DocuSign signing.",
      },
    });
    return { ok: true, signingUrl: view.url, envelopeId: env.envelopeId };
  } catch (e) {
    if (e instanceof DocuSignNotConfiguredError) {
      return {
        ok: false,
        reason: "not_configured",
        message: e.message,
      };
    }
    if (e instanceof DocuSignConsentRequiredError) {
      return {
        ok: false,
        reason: "consent_required",
        message:
          "Open the consent URL once (logged in as the DocuSign admin) to grant impersonation, then retry.",
        consentUrl: e.consentUrl,
      };
    }
    console.error("[requestAuthorizeAndSign] failed:", e);
    const baseMsg =
      e instanceof Error ? e.message : "Unknown DocuSign error";
    const cause = (e as { cause?: { message?: string } })?.cause?.message;
    return {
      ok: false,
      reason: "error",
      message: cause ? `${baseMsg} (cause: ${cause})` : baseMsg,
    };
  }
}

export async function submitNps(
  token: string,
  bookingId: string,
  formData: FormData,
) {
  const leadId = await authLead(token);
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
  });
  if (!booking || booking.leadId !== leadId) throw new Error("Forbidden");

  const rating = Math.max(0, Math.min(10, Number(formData.get("rating")) || 0));
  const comment = String(formData.get("comment") || "").trim();
  await prisma.booking.update({
    where: { id: bookingId },
    data: {
      npsRating: rating,
      npsComment: comment || null,
      npsSubmittedAt: new Date(),
    },
  });
  await prisma.portalMessage.create({
    data: {
      leadId,
      sender: "client",
      body: `Submitted feedback (NPS ${rating}/10)${
        comment ? `: ${comment}` : ""
      }.`,
    },
  });
  revalidatePath(`/portal/${token}`);
}

export async function sendPortalMessage(token: string, formData: FormData) {
  const leadId = await authLead(token);
  const body = String(formData.get("body") || "").trim();
  if (!body) return;
  await prisma.portalMessage.create({
    data: { leadId, sender: "client", body },
  });
  revalidatePath(`/portal/${token}`);
}

export async function uploadPortalDocument(
  token: string,
  formData: FormData,
) {
  const leadId = await authLead(token);
  const file = formData.get("file");
  const docType = String(formData.get("docType") || "passport");
  if (!(file instanceof File) || file.size === 0) return;

  const dir = path.join(process.cwd(), "public", "uploads");
  await mkdir(dir, { recursive: true });
  const safe = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const fname = `${randomBytes(8).toString("hex")}-${safe}`;
  const buf = Buffer.from(await file.arrayBuffer());
  await writeFile(path.join(dir, fname), buf);

  await prisma.document.create({
    data: {
      leadId,
      name: file.name,
      type: docType,
      url: `/uploads/${fname}`,
      source: "client",
    },
  });
  revalidatePath(`/portal/${token}`);
}

// ─── AI Suggest (Round 3, item 5) ───────────────────────────────────────────
import {
  refineSuggestion,
  type RefineSection,
  type RefineResult,
} from "@/lib/ai-refine";

/**
 * Portal-side "AI Suggest" action. The client clicks a button next to the
 * flights / restaurants / external sections, optionally types a guiding
 * instruction, and we ask Claude for alternative picks. Results are
 * returned to the client component for inline rendering — nothing is
 * persisted. The curator can choose to fold them in via the staff edit
 * flow.
 *
 * Auth: requires a verified portal cookie. dayNumber is only used to
 * scope the context for per-day sections (restaurants/externals); for
 * flights it's ignored.
 */
export async function refineSuggestionAction(
  token: string,
  section: RefineSection,
  userInstruction: string,
  dayNumber?: number,
): Promise<RefineResult> {
  const leadId = await authLead(token);
  const lead = await prisma.lead.findUnique({
    where: { id: leadId },
    include: {
      travellers: true,
      itineraries: {
        orderBy: { createdAt: "desc" },
        take: 1,
        include: { days: { orderBy: { dayNumber: "asc" } } },
      },
    },
  });
  if (!lead) return { ok: false, reason: "Lead not found." };
  const itinerary = lead.itineraries[0];
  if (!itinerary) return { ok: false, reason: "No itinerary on this portal." };

  // Build a compact context: lead profile + day digest. Days are
  // summarised (no images, no service manifests) to keep the prompt
  // small — Haiku doesn't need the whole structured payload.
  const itineraryContext = {
    title: itinerary.title,
    subtitle: itinerary.subtitle,
    departureDate: itinerary.departureDate?.toISOString().slice(0, 10) ?? null,
    flightSuggestions: itinerary.flightSuggestions
      ? safeJson(itinerary.flightSuggestions)
      : [],
    lead: {
      contactName: lead.contactName,
      budgetRange: lead.budgetRange,
      paxAdults: lead.paxAdults,
      paxChildren: lead.paxChildren,
      paxInfants: lead.paxInfants,
      accommodationPref: lead.accommodationPref,
      specialRequirements: lead.specialRequirements,
      destinationInterest: lead.destinationInterest,
    },
    travellers: lead.travellers.map((t) => ({
      firstName: t.firstName,
      type: t.type,
      dietary: t.dietary,
      allergies: t.allergies,
      specialOccasion: t.specialOccasion,
    })),
    days: itinerary.days.map((d) => {
      const items = safeJson<{
        restaurantSuggestions?: unknown[];
        externalSuggestions?: unknown[];
        hotelName?: string;
        destinationName?: string;
        pacingTag?: string;
      }>(d.items) ?? {};
      return {
        dayNumber: d.dayNumber,
        dayTitle: d.dayTitle,
        destinationName: items.destinationName ?? null,
        hotelName: items.hotelName ?? null,
        pacingTag: items.pacingTag ?? null,
        restaurantSuggestions: items.restaurantSuggestions ?? [],
        externalSuggestions: items.externalSuggestions ?? [],
      };
    }),
  };

  return refineSuggestion({
    section,
    itineraryContext,
    userInstruction: userInstruction.trim() || undefined,
    dayNumber,
  });
}

function safeJson<T = unknown>(s: string | null | undefined): T | null {
  if (!s) return null;
  try {
    return JSON.parse(s) as T;
  } catch {
    return null;
  }
}
