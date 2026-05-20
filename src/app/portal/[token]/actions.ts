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

  // Render the existing WayFind-style itinerary PDF in-memory by forwarding
  // this request's portal session cookie so the PDF route's auth check passes.
  let pdfBuffer: Buffer;
  try {
    const { cookies } = await import("next/headers");
    const jar = await cookies();
    const cookieHeader = jar
      .getAll()
      .map((c) => `${c.name}=${c.value}`)
      .join("; ");
    const baseUrl =
      (await getSetting(SETTING_KEYS.publicUrl)) ||
      process.env.PUBLIC_URL ||
      "http://localhost:3000";
    const pdfUrl = `${baseUrl.replace(/\/+$/, "")}/api/pdf/itinerary/${itineraryId}`;
    const res = await fetch(pdfUrl, {
      headers: cookieHeader ? { cookie: cookieHeader } : undefined,
    });
    if (!res.ok) {
      throw new Error(`PDF render failed: ${res.status}`);
    }
    const ab = await res.arrayBuffer();
    pdfBuffer = Buffer.from(ab);
  } catch (e) {
    return {
      ok: false,
      reason: "error",
      message: `Could not render itinerary PDF: ${e instanceof Error ? e.message : "unknown"}`,
    };
  }

  const signerName = lead.contactName;
  const fileName = `itinerary-${itinerary.tripId ?? itineraryId.slice(-6)}.pdf`;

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
    return {
      ok: false,
      reason: "error",
      message: e instanceof Error ? e.message : "Unknown DocuSign error",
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
