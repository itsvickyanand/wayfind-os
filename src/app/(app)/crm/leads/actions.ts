"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/session";
import { audit } from "@/lib/audit";
import { createPortalInvite } from "@/lib/portal";
import { portalLink } from "@/lib/url";
import { sendWhatsApp, buildInviteMessage } from "@/lib/whatsapp";
import { notify, usersWithRole } from "@/lib/notify";
import { parseCsv } from "@/lib/csv";
import { setToast } from "@/lib/toast";

function num(fd: FormData, key: string, dflt = 0) {
  const v = Number(fd.get(key));
  return Number.isFinite(v) ? v : dflt;
}
function str(fd: FormData, key: string) {
  const v = fd.get(key);
  return v ? String(v) : null;
}

export async function createLead(formData: FormData) {
  const user = await requirePermission("crm.leads.create");
  const contactName = str(formData, "contactName");
  if (!contactName) throw new Error("Contact name required");

  const lead = await prisma.lead.create({
    data: {
      ownerId: user.id,
      contactName,
      email: str(formData, "email"),
      phone: str(formData, "phone"),
      city: str(formData, "city"),
      source: str(formData, "source") ?? "manual",
      destinationInterest: str(formData, "destinationInterest"),
      travelDates: str(formData, "travelDates"),
      paxAdults: num(formData, "paxAdults", 1),
      paxChildren: num(formData, "paxChildren"),
      paxInfants: num(formData, "paxInfants"),
      budgetRange: str(formData, "budgetRange"),
      accommodationPref: str(formData, "accommodationPref"),
      specialRequirements: str(formData, "specialRequirements"),
      notes: str(formData, "notes"),
      activities: {
        create: [
          { type: "note", summary: "Lead created.", createdBy: user.id },
        ],
      },
    },
  });
  await audit(user.id, "lead.create", "Lead", lead.id);
  await setToast("Lead created");
  const managers = await usersWithRole(["Sales Manager", "Admin"]);
  await notify(
    managers,
    "lead.new",
    `New lead: ${contactName}${
      lead.destinationInterest ? ` (${lead.destinationInterest})` : ""
    }`,
    `/crm/leads/${lead.id}`,
  );
  redirect(`/crm/leads/${lead.id}`);
}

export async function updateLead(id: string, formData: FormData) {
  const user = await requirePermission("crm.leads.edit");
  await prisma.lead.update({
    where: { id },
    data: {
      contactName: str(formData, "contactName") ?? undefined,
      email: str(formData, "email"),
      phone: str(formData, "phone"),
      city: str(formData, "city"),
      destinationInterest: str(formData, "destinationInterest"),
      travelDates: str(formData, "travelDates"),
      paxAdults: num(formData, "paxAdults", 1),
      paxChildren: num(formData, "paxChildren"),
      paxInfants: num(formData, "paxInfants"),
      budgetRange: str(formData, "budgetRange"),
      accommodationPref: str(formData, "accommodationPref"),
      specialRequirements: str(formData, "specialRequirements"),
      notes: str(formData, "notes"),
    },
  });
  await audit(user.id, "lead.update", "Lead", id);
  await setToast("Lead saved");
  revalidatePath(`/crm/leads/${id}`);
}

export async function changeStage(id: string, formData: FormData) {
  const user = await requirePermission("crm.leads.edit");
  const stage = String(formData.get("stage"));
  const lostReason = formData.get("lostReason")
    ? String(formData.get("lostReason"))
    : null;

  await prisma.lead.update({
    where: { id },
    data: {
      stage,
      lostReason: stage === "lost" || stage === "cold" ? lostReason : null,
      activities: {
        create: [
          {
            type: "stage_change",
            summary: `Stage changed to ${stage}${
              lostReason ? ` (${lostReason})` : ""
            }`,
            createdBy: user.id,
          },
        ],
      },
    },
  });
  await audit(user.id, "lead.stage_change", "Lead", id, { stage });
  await setToast(`Stage updated to ${stage.replace(/_/g, " ")}`);
  revalidatePath(`/crm/leads/${id}`);
}

export async function addActivity(id: string, formData: FormData) {
  const user = await requirePermission("crm.leads.edit");
  const type = String(formData.get("type") || "note");
  const summary = String(formData.get("summary") || "").trim();
  if (!summary) return;
  await prisma.leadActivity.create({
    data: { leadId: id, type, summary, createdBy: user.id },
  });
  await audit(user.id, "lead.activity", "Lead", id, { type });
  revalidatePath(`/crm/leads/${id}`);
}

export async function staffReply(id: string, formData: FormData) {
  const user = await requirePermission("crm.leads.edit");
  const body = String(formData.get("body") || "").trim();
  if (!body) return;
  await prisma.portalMessage.create({
    data: { leadId: id, sender: "staff", body },
  });
  await audit(user.id, "portal.reply", "Lead", id);
  revalidatePath(`/crm/leads/${id}`);
}

export async function resolveChangeRequest(
  leadId: string,
  crId: string,
  status: "accepted" | "rejected",
) {
  const user = await requirePermission("crm.leads.edit");
  await prisma.changeRequest.update({
    where: { id: crId },
    data: { status },
  });
  await audit(user.id, `changerequest.${status}`, "ChangeRequest", crId);
  revalidatePath(`/crm/leads/${leadId}`);
}

export async function importLeadsCsv(formData: FormData) {
  const user = await requirePermission("crm.leads.create");
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return;
  const rows = parseCsv(await file.text());
  let created = 0;
  for (const row of rows) {
    const contactName = row.contactName ?? row.name;
    if (!contactName) continue;
    await prisma.lead.create({
      data: {
        ownerId: user.id,
        contactName,
        email: row.email || null,
        phone: row.phone || null,
        city: row.city || null,
        source: row.source || "import",
        destinationInterest: row.destinationInterest || null,
        travelDates: row.travelDates || null,
        paxAdults: Number(row.paxAdults) || 1,
        paxChildren: Number(row.paxChildren) || 0,
        paxInfants: Number(row.paxInfants) || 0,
        budgetRange: row.budgetRange || null,
        notes: row.notes || null,
      },
    });
    created++;
  }
  await audit(user.id, "lead.import", "Lead", undefined, { count: created });
  await setToast(
    `Imported ${created} lead${created === 1 ? "" : "s"}`,
    created > 0 ? "success" : "warning",
  );
  revalidatePath("/crm/leads");
}

export async function sendPortalInvite(id: string) {
  const user = await requirePermission("itinerary.send_to_client");
  const lead = await prisma.lead.findUnique({
    where: { id },
    include: { owner: { select: { name: true } } },
  });
  if (!lead) throw new Error("Lead not found");

  const { token, otp } = await createPortalInvite(id);
  const fullLink = await portalLink(token, otp);
  const message = buildInviteMessage({
    clientName: lead.contactName,
    curatorName: lead.owner?.name ?? "Red Letter Holidays",
    link: fullLink,
    otp,
  });

  // Attempt a real WhatsApp send if a provider is configured and the lead has
  // a phone number. Falls back to manual share otherwise.
  const wa = await sendWhatsApp(lead.phone, message);

  let summary = `Portal invite generated. ${fullLink} · OTP ${otp} (valid 7 days)`;
  if (wa.ok) {
    summary += ` · sent via ${wa.provider}`;
  } else if (wa.reason !== "missing_phone" && wa.reason !== "not_configured") {
    summary += ` · WhatsApp send failed: ${wa.reason}`;
  }
  await prisma.leadActivity.create({
    data: {
      leadId: id,
      type: "note",
      summary,
      createdBy: user.id,
    },
  });
  await audit(user.id, "portal.invite", "Lead", id, {
    sent: wa.ok ? wa.provider : false,
  });
  await setToast(
    wa.ok
      ? `Portal invite sent via ${wa.provider} (OTP ${otp})`
      : `Portal invite generated — copy & share (OTP ${otp})`,
    wa.ok ? "success" : "info",
  );
  revalidatePath(`/crm/leads/${id}`);
}

export async function convertToClient(id: string) {
  const user = await requirePermission("crm.clients.edit");
  const lead = await prisma.lead.findUnique({ where: { id } });
  if (!lead) throw new Error("Lead not found");
  if (lead.clientId) {
    revalidatePath(`/crm/leads/${id}`);
    return;
  }
  const client = await prisma.client.create({
    data: {
      name: lead.contactName,
      email: lead.email,
      phone: lead.phone,
      city: lead.city,
    },
  });
  await prisma.lead.update({
    where: { id },
    data: { clientId: client.id },
  });
  await audit(user.id, "client.create", "Client", client.id, { fromLead: id });
  revalidatePath(`/crm/leads/${id}`);
}
