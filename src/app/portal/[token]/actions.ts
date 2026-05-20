"use server";

import { revalidatePath } from "next/cache";
import { writeFile, mkdir } from "fs/promises";
import path from "path";
import { randomBytes } from "crypto";
import { prisma } from "@/lib/prisma";
import { verifyOtp, getPortalLeadId, tokenLeadId } from "@/lib/portal";
import { notify } from "@/lib/notify";
import { recomputeClientLoyalty } from "@/lib/loyalty";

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
