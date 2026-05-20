import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/session";
import { getPortalLeadId } from "@/lib/portal";
import {
  renderItineraryPdfBuffer,
  ItineraryNotFoundError,
} from "@/lib/itinerary-pdf-renderer";

export const runtime = "nodejs";

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;

  // Auth: either a staff session, OR a portal session for the lead that owns
  // this itinerary. The portal "Authorise & Sign" action needs the same PDF.
  const user = await getSessionUser();
  if (!user) {
    const portalLead = await getPortalLeadId();
    if (!portalLead) return new NextResponse("Unauthorized", { status: 401 });
    const owning = await prisma.itinerary.findUnique({
      where: { id },
      select: { leadId: true },
    });
    if (!owning || owning.leadId !== portalLead) {
      return new NextResponse("Unauthorized", { status: 401 });
    }
  }

  try {
    const { buffer, fileName } = await renderItineraryPdfBuffer(id);
    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="${fileName}"`,
      },
    });
  } catch (e) {
    if (e instanceof ItineraryNotFoundError) {
      return new NextResponse("Not found", { status: 404 });
    }
    throw e;
  }
}
