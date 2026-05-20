/**
 * DocuSign embedded signing return URL.
 *
 * The recipient view appends `?event=signing_complete|cancel|decline|...`
 * when DocuSign redirects the client back into the portal after signing.
 * We refresh the envelope status, pull the signed PDF on success, and bounce
 * the client back to /portal/<token> with a tone toast.
 */
import { NextResponse, NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { setToast } from "@/lib/toast";
import { recomputeClientLoyalty } from "@/lib/loyalty";
import { notify } from "@/lib/notify";
import {
  getEnvelopeStatus,
  downloadSignedPdf,
} from "@/lib/docusign";
import { writeFile, mkdir } from "fs/promises";
import path from "path";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const envelopeId = url.searchParams.get("envelopeId") ?? "";
  const token = url.searchParams.get("token") ?? "";
  const itineraryId = url.searchParams.get("itineraryId") ?? "";
  const event = url.searchParams.get("event") ?? "";

  if (!envelopeId || !token) {
    return NextResponse.redirect(new URL(`/portal/${token}`, req.url));
  }

  const envelope = await prisma.signingEnvelope.findUnique({
    where: { envelopeId },
    include: { lead: true, itinerary: true },
  });
  if (!envelope) {
    await setToast("Signing session not found.", "warning");
    return NextResponse.redirect(new URL(`/portal/${token}`, req.url));
  }

  // Confirm with DocuSign rather than trusting the URL param.
  let dsStatus = envelope.status;
  try {
    const s = await getEnvelopeStatus(envelopeId);
    dsStatus = s.status;
  } catch (e) {
    console.error("[ds:return] getEnvelopeStatus failed:", e);
  }

  await prisma.signingEnvelope.update({
    where: { envelopeId },
    data: {
      status: dsStatus,
      completedAt: dsStatus === "completed" ? new Date() : envelope.completedAt,
      declineReason:
        dsStatus === "declined" || event === "decline"
          ? "Client declined to sign"
          : envelope.declineReason,
    },
  });

  if (dsStatus === "completed") {
    // Pull signed PDF, persist as Document, move itinerary → approved, create booking.
    try {
      const signed = await downloadSignedPdf(envelopeId);
      const fileName = `signed-itinerary-${envelope.itineraryId.slice(-6)}-${Date.now()}.pdf`;
      const uploadsDir = path.join(process.cwd(), "public", "uploads", "signed");
      await mkdir(uploadsDir, { recursive: true });
      await writeFile(path.join(uploadsDir, fileName), signed);
      const publicHref = `/uploads/signed/${fileName}`;

      await prisma.document.create({
        data: {
          leadId: envelope.leadId,
          name: `Signed itinerary · ${envelope.itinerary.title ?? "Journey"}`,
          type: "signed_itinerary",
          url: publicHref,
          source: "docusign",
        },
      });
      await prisma.signingEnvelope.update({
        where: { envelopeId },
        data: { signedPdfUrl: publicHref },
      });
    } catch (e) {
      console.error("[ds:return] downloadSignedPdf failed:", e);
    }

    // Move itinerary + lead forward.
    await prisma.itinerary.update({
      where: { id: itineraryId || envelope.itineraryId },
      data: { status: "approved" },
    });
    const quote = await prisma.quotation.findFirst({
      where: { itineraryId: itineraryId || envelope.itineraryId },
      orderBy: { createdAt: "desc" },
    });
    if (quote) {
      await prisma.quotation.update({
        where: { id: quote.id },
        data: { status: "accepted" },
      });
    }
    const existing = await prisma.booking.findFirst({
      where: { leadId: envelope.leadId },
    });
    if (!existing) {
      await prisma.booking.create({
        data: {
          leadId: envelope.leadId,
          clientId: envelope.lead.clientId ?? null,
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
    if (envelope.lead.clientId) {
      await recomputeClientLoyalty(envelope.lead.clientId);
    }
    const updated = await prisma.lead.update({
      where: { id: envelope.leadId },
      data: { stage: "booking_confirmed" },
    });
    if (updated.ownerId) {
      await notify(
        [updated.ownerId],
        "portal.signed",
        `${updated.contactName} signed via DocuSign — trip confirmed`,
        `/crm/leads/${envelope.leadId}`,
      );
    }
    await prisma.portalMessage.create({
      data: {
        leadId: envelope.leadId,
        sender: "client",
        body: "Itinerary signed via DocuSign.",
      },
    });
    await setToast("Signed and confirmed — welcome aboard.", "success");
  } else if (
    dsStatus === "declined" ||
    event === "decline" ||
    event === "cancel"
  ) {
    await setToast("Signing was cancelled. You can retry any time.", "warning");
  } else {
    await setToast(
      `Signing returned status: ${dsStatus || event || "unknown"}.`,
      "info",
    );
  }

  return NextResponse.redirect(new URL(`/portal/${token}`, req.url));
}
