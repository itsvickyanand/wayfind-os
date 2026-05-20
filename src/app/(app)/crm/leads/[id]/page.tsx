import { notFound } from "next/navigation";
import Link from "next/link";
import {
  Mail,
  Phone,
  MapPin,
  CalendarClock,
  Wallet,
  Users as UsersIcon,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requirePermission, can } from "@/lib/session";
import { STAGE_LABEL, stageColor } from "@/lib/crm";
import { cover } from "@/lib/cover";
import {
  Card,
  Input,
  Textarea,
  Field,
  Button,
  Badge,
  Select,
} from "@/components/ui";
import { StageForm } from "@/components/stage-form";
import { StageStepper } from "@/components/stage-stepper";
import { SubmitButton } from "@/components/submit-button";
import { InviteShare, type InviteSession } from "@/components/invite-share";
import {
  TravellersCard,
  type TravellerRow,
} from "@/components/travellers-card";
import QRCode from "qrcode";
import { portalLink } from "@/lib/url";
import { buildInviteMessage } from "@/lib/whatsapp";
import {
  saveTraveller,
  deleteTraveller,
} from "../travellers-actions";
import {
  saveVisaApplication,
  deleteVisaApplication,
} from "../visa-actions";
import {
  updateLead,
  changeStage,
  addActivity,
  convertToClient,
  sendPortalInvite,
  staffReply,
  resolveChangeRequest,
} from "../actions";

export default async function LeadDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  await requirePermission("crm.leads.view_own");

  const lead = await prisma.lead.findUnique({
    where: { id },
    include: {
      owner: { select: { name: true } },
      client: true,
      activities: { orderBy: { createdAt: "desc" } },
      portalSessions: { orderBy: { createdAt: "desc" } },
    },
  });
  if (!lead) notFound();

  const canEdit = await can("crm.leads.edit");
  const canConvert = await can("crm.clients.edit");
  const canInvite = await can("itinerary.send_to_client");
  const inviteAction = sendPortalInvite.bind(null, id);

  const [changeRequests, portalMessages, documents, travellers, latestBooking] =
    await Promise.all([
      prisma.changeRequest.findMany({
        where: { itinerary: { leadId: id } },
        orderBy: { createdAt: "desc" },
      }),
      prisma.portalMessage.findMany({
        where: { leadId: id },
        orderBy: { createdAt: "asc" },
      }),
      prisma.document.findMany({
        where: { leadId: id },
        orderBy: { createdAt: "desc" },
      }),
      prisma.traveller.findMany({
        where: { leadId: id },
        orderBy: [{ isPrimary: "desc" }, { type: "asc" }, { firstName: "asc" }],
        include: { visaApplications: { orderBy: { createdAt: "asc" } } },
      }),
      prisma.booking.findFirst({
        where: { leadId: id },
        orderBy: { createdAt: "desc" },
        select: { departureDate: true },
      }),
    ]);

  const travellerRows: TravellerRow[] = travellers.map((t) => ({
    id: t.id,
    isPrimary: t.isPrimary,
    firstName: t.firstName,
    lastName: t.lastName,
    type: t.type,
    gender: t.gender,
    dateOfBirth: t.dateOfBirth ? t.dateOfBirth.toISOString() : null,
    nationality: t.nationality,
    passportNumber: t.passportNumber,
    passportExpiry: t.passportExpiry ? t.passportExpiry.toISOString() : null,
    passportImageUrl: t.passportImageUrl,
    dietary: t.dietary,
    allergies: t.allergies,
    specialRequirements: t.specialRequirements,
    specialOccasion: t.specialOccasion,
    visaApplications: t.visaApplications.map((v) => ({
      id: v.id,
      country: v.country,
      visaType: v.visaType,
      status: v.status,
      submittedAt: v.submittedAt?.toISOString() ?? null,
      approvedAt: v.approvedAt?.toISOString() ?? null,
      stampedAt: v.stampedAt?.toISOString() ?? null,
      referenceNumber: v.referenceNumber,
      notes: v.notes,
    })),
  }));
  const saveTravellerAction = saveTraveller.bind(null, id);
  const deleteTravellerAction = deleteTraveller.bind(null, id);
  const saveVisaActionBound = saveVisaApplication.bind(null, id);
  const deleteVisaActionBound = deleteVisaApplication.bind(null, id);
  const replyAction = staffReply.bind(null, id);
  const updateAction = updateLead.bind(null, id);

  const inviteSessions: InviteSession[] = canInvite
    ? await Promise.all(
        lead.portalSessions.map(async (ps) => {
          const url = await portalLink(ps.token, ps.otp);
          const qr = await QRCode.toDataURL(url, { width: 256, margin: 1 });
          const message = buildInviteMessage({
            clientName: lead.contactName,
            curatorName: lead.owner?.name ?? "Red Letter Holidays",
            link: url,
            otp: ps.otp,
          });
          const phoneDigits = lead.phone?.replace(/[^0-9]/g, "") ?? "";
          const wa = phoneDigits
            ? `https://wa.me/${phoneDigits}?text=${encodeURIComponent(message)}`
            : `https://wa.me/?text=${encodeURIComponent(message)}`;
          const email = `mailto:${lead.email ?? ""}?subject=${encodeURIComponent(
            "Your private journey with Red Letter Holidays",
          )}&body=${encodeURIComponent(message)}`;
          return {
            id: ps.id,
            token: ps.token,
            otp: ps.otp,
            verified: ps.verified,
            expiresAt: ps.expiresAt.toISOString(),
            fullUrl: url,
            qrDataUrl: qr,
            whatsappHref: wa,
            emailHref: email,
            message,
          };
        }),
      )
    : [];
  const stageAction = changeStage.bind(null, id);
  const activityAction = addActivity.bind(null, id);
  const convertAction = convertToClient.bind(null, id);

  // Try to find a destination master matching the lead's interest text.
  const destMatch = lead.destinationInterest
    ? await prisma.destination.findFirst({
        where: {
          name: {
            in: lead.destinationInterest
              .split(/[,&/]+/)
              .map((s) => s.trim())
              .filter(Boolean),
          },
        },
        select: { name: true, coverUrl: true },
      })
    : null;
  const coverArt = cover(
    destMatch?.name ?? lead.destinationInterest ?? lead.contactName,
    destMatch?.coverUrl,
  );
  const totalPax = lead.paxAdults + lead.paxChildren + lead.paxInfants;
  const initials = lead.contactName
    .split(/\s+/)
    .map((p) => p[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <div>
      {/* Editorial hero */}
      <section
        className="relative mb-7 overflow-hidden rounded-2xl border border-line text-white shadow-[0_18px_46px_-22px_rgba(26,23,20,0.35)]"
        style={coverArt.style}
      >
        <div
          className="pointer-events-none absolute inset-0 opacity-30"
          style={coverArt.overlay}
        />
        <div className="relative flex flex-col gap-6 p-8 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex min-w-0 items-start gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/15 font-display text-xl font-semibold text-white ring-1 ring-inset ring-white/15">
              {initials}
            </div>
            <div className="min-w-0">
              <div className="mb-1.5 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.22em] text-white/65">
                <span>Lead · {lead.source}</span>
                <Badge color={stageColor(lead.stage)}>
                  {STAGE_LABEL[lead.stage] ?? lead.stage}
                </Badge>
              </div>
              <h1 className="font-display text-4xl font-semibold leading-tight">
                {lead.contactName}
              </h1>
              <div className="mt-3 flex flex-wrap items-center gap-3 text-sm text-white/75">
                {lead.email && (
                  <span className="inline-flex items-center gap-1.5">
                    <Mail className="h-3.5 w-3.5" />
                    {lead.email}
                  </span>
                )}
                {lead.phone && (
                  <span className="inline-flex items-center gap-1.5">
                    <Phone className="h-3.5 w-3.5" />
                    {lead.phone}
                  </span>
                )}
                {lead.city && (
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5" />
                    {lead.city}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {lead.client ? (
              <Link
                href={`/crm/clients/${lead.client.id}`}
                className="rounded-lg border border-white/25 bg-white/5 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-white/15"
              >
                View client →
              </Link>
            ) : (
              canConvert && (
                <form action={convertAction}>
                  <button className="rounded-lg border border-white/25 bg-white/5 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-white/15">
                    Convert to client
                  </button>
                </form>
              )
            )}
          </div>
        </div>
      </section>

      {/* Stage stepper + summary chips */}
      <Card className="mb-6">
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_auto]">
          <StageStepper current={lead.stage} />
          {canEdit && (
            <div className="lg:border-l lg:border-line lg:pl-5">
              <div className="mb-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-muted">
                Move to
              </div>
              <StageForm current={lead.stage} action={stageAction} />
            </div>
          )}
        </div>
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Chip
            icon={<MapPin className="h-3.5 w-3.5" />}
            label="Destination"
            value={lead.destinationInterest ?? "—"}
          />
          <Chip
            icon={<CalendarClock className="h-3.5 w-3.5" />}
            label="Travel"
            value={lead.travelDates ?? "—"}
          />
          <Chip
            icon={<UsersIcon className="h-3.5 w-3.5" />}
            label="Travellers"
            value={`${totalPax} pax · ${lead.paxAdults}A${
              lead.paxChildren ? ` ${lead.paxChildren}C` : ""
            }${lead.paxInfants ? ` ${lead.paxInfants}I` : ""}`}
          />
          <Chip
            icon={<Wallet className="h-3.5 w-3.5" />}
            label="Budget"
            value={lead.budgetRange ?? "—"}
          />
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <div className="mb-4 text-xs font-medium uppercase tracking-wider text-muted">
              Lead Details
            </div>
            <form
              action={updateAction}
              className="grid grid-cols-1 gap-4 sm:grid-cols-2"
            >
              <Field label="Contact Name">
                <Input
                  name="contactName"
                  defaultValue={lead.contactName}
                  disabled={!canEdit}
                />
              </Field>
              <Field label="Email">
                <Input
                  name="email"
                  defaultValue={lead.email ?? ""}
                  disabled={!canEdit}
                />
              </Field>
              <Field label="Phone">
                <Input
                  name="phone"
                  defaultValue={lead.phone ?? ""}
                  disabled={!canEdit}
                />
              </Field>
              <Field label="City">
                <Input
                  name="city"
                  defaultValue={lead.city ?? ""}
                  disabled={!canEdit}
                />
              </Field>
              <Field label="Destination Interest">
                <Input
                  name="destinationInterest"
                  defaultValue={lead.destinationInterest ?? ""}
                  disabled={!canEdit}
                />
              </Field>
              <Field label="Travel Dates">
                <Input
                  name="travelDates"
                  defaultValue={lead.travelDates ?? ""}
                  disabled={!canEdit}
                />
              </Field>
              <Field label="Budget Range">
                <Input
                  name="budgetRange"
                  defaultValue={lead.budgetRange ?? ""}
                  disabled={!canEdit}
                />
              </Field>
              <Field label="Accommodation Preference">
                <Input
                  name="accommodationPref"
                  defaultValue={lead.accommodationPref ?? ""}
                  disabled={!canEdit}
                />
              </Field>
              <Field label="Adults">
                <Input
                  name="paxAdults"
                  type="number"
                  defaultValue={lead.paxAdults}
                  disabled={!canEdit}
                />
              </Field>
              <Field label="Children">
                <Input
                  name="paxChildren"
                  type="number"
                  defaultValue={lead.paxChildren}
                  disabled={!canEdit}
                />
              </Field>
              <Field label="Infants">
                <Input
                  name="paxInfants"
                  type="number"
                  defaultValue={lead.paxInfants}
                  disabled={!canEdit}
                />
              </Field>
              <div />
              <div className="sm:col-span-2">
                <Field label="Special Requirements">
                  <Textarea
                    name="specialRequirements"
                    rows={2}
                    defaultValue={lead.specialRequirements ?? ""}
                    disabled={!canEdit}
                  />
                </Field>
              </div>
              <div className="sm:col-span-2">
                <Field label="Notes">
                  <Textarea
                    name="notes"
                    rows={3}
                    defaultValue={lead.notes ?? ""}
                    disabled={!canEdit}
                  />
                </Field>
              </div>
              {canEdit && (
                <div className="sm:col-span-2">
                  <SubmitButton pendingText="Saving…">
                    Save changes
                  </SubmitButton>
                </div>
              )}
            </form>
          </Card>

          <Card>
            <div className="mb-4 text-xs font-medium uppercase tracking-wider text-muted">
              Activity Timeline
            </div>
            <ol className="relative space-y-4 border-l border-line pl-5">
              {lead.activities.map((a) => (
                <li key={a.id} className="relative">
                  <span className="absolute -left-[1.45rem] top-1.5 h-2 w-2 rounded-full bg-brand ring-4 ring-brand-tint" />
                  <div className="text-[11px] uppercase tracking-wider text-muted">
                    {a.type} ·{" "}
                    {new Date(a.createdAt).toLocaleString("en-IN", {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                  </div>
                  <div className="text-sm text-foreground">{a.summary}</div>
                </li>
              ))}
              {lead.activities.length === 0 && (
                <li className="text-sm text-muted">No activity yet.</li>
              )}
            </ol>
          </Card>
        </div>

        <div className="space-y-4">
          {canEdit && (
            <Card>
              <div className="mb-3 text-xs font-medium uppercase tracking-wider text-muted">
                Log activity
              </div>
              <form action={activityAction} className="space-y-3">
                <Select name="type" defaultValue="note">
                  <option value="note">Note</option>
                  <option value="call">Call</option>
                  <option value="email">Email</option>
                  <option value="whatsapp">WhatsApp</option>
                  <option value="meeting">Meeting</option>
                </Select>
                <Textarea
                  name="summary"
                  rows={2}
                  placeholder="What happened?"
                  required
                />
                <Button type="submit" size="sm">
                  Add
                </Button>
              </form>
            </Card>
          )}

          {canEdit && (
            <TravellersCard
              travellers={travellerRows}
              departureDate={
                latestBooking?.departureDate?.toISOString() ?? null
              }
              saveAction={saveTravellerAction}
              deleteAction={deleteTravellerAction}
              saveVisaAction={saveVisaActionBound}
              deleteVisaAction={deleteVisaActionBound}
            />
          )}

          {canInvite && (
            <Card>
              <div className="mb-3 flex items-center justify-between">
                <div className="text-xs font-medium uppercase tracking-wider text-muted">
                  Client Portal
                </div>
                <form action={inviteAction}>
                  <Button type="submit" size="sm">
                    {inviteSessions.length > 0
                      ? "+ New invite"
                      : "Send portal invite"}
                  </Button>
                </form>
              </div>
              {inviteSessions.length === 0 ? (
                <p className="text-xs text-muted">
                  No invites issued yet. Generate one to share a private trip
                  link with the client.
                </p>
              ) : (
                <div className="space-y-2">
                  {inviteSessions.map((s) => (
                    <InviteShare key={s.id} session={s} />
                  ))}
                </div>
              )}
            </Card>
          )}

          {canEdit && changeRequests.length > 0 && (
            <Card>
              <div className="mb-3 text-xs font-medium uppercase tracking-wider text-muted">
                Change Requests
              </div>
              <ul className="space-y-2 text-xs">
                {changeRequests.map((cr) => {
                  let det: Record<string, unknown> = {};
                  try {
                    det = cr.details ? JSON.parse(cr.details) : {};
                  } catch {}
                  return (
                    <li
                      key={cr.id}
                      className="rounded-lg border border-line bg-background/40 p-2.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-medium capitalize text-foreground">
                          {cr.changeType.replace(/_/g, " ")}
                        </span>
                        <Badge
                          color={
                            cr.status === "accepted"
                              ? "green"
                              : cr.status === "rejected"
                                ? "red"
                                : "amber"
                          }
                        >
                          {cr.status}
                        </Badge>
                      </div>
                      <div className="mt-1 truncate text-muted">
                        {Object.entries(det)
                          .map(
                            ([k, v]) =>
                              `${k}: ${Array.isArray(v) ? v.join(", ") : v}`,
                          )
                          .join(" · ")}
                      </div>
                      {cr.priceDelta !== 0 && (
                        <div
                          className={
                            cr.priceDelta < 0
                              ? "text-green-600"
                              : "text-red-600"
                          }
                        >
                          Impact ₹
                          {Math.round(cr.priceDelta).toLocaleString("en-IN")}
                        </div>
                      )}
                      {cr.status === "pending" && (
                        <div className="mt-2 flex gap-2">
                          <form
                            action={resolveChangeRequest.bind(
                              null,
                              id,
                              cr.id,
                              "accepted",
                            )}
                          >
                            <button className="rounded-md bg-green-600 px-2.5 py-1 text-white">
                              Accept
                            </button>
                          </form>
                          <form
                            action={resolveChangeRequest.bind(
                              null,
                              id,
                              cr.id,
                              "rejected",
                            )}
                          >
                            <button className="rounded-md bg-zinc-200 px-2.5 py-1 text-zinc-700">
                              Reject
                            </button>
                          </form>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </Card>
          )}

          {canEdit && (
            <Card>
              <div className="mb-3 text-xs font-medium uppercase tracking-wider text-muted">
                Portal Messages
              </div>
              <div className="mb-3 space-y-2">
                {portalMessages.length === 0 && (
                  <p className="text-xs text-muted">No messages yet.</p>
                )}
                {portalMessages.map((m) => (
                  <div
                    key={m.id}
                    className={`max-w-[85%] rounded-lg px-3 py-1.5 text-xs ${
                      m.sender === "staff"
                        ? "ml-auto bg-brand text-white"
                        : "bg-background text-foreground ring-1 ring-inset ring-line"
                    }`}
                  >
                    {m.body}
                  </div>
                ))}
              </div>
              <form action={replyAction} className="flex gap-2">
                <Input name="body" placeholder="Reply to client…" />
                <Button type="submit" size="sm">
                  Send
                </Button>
              </form>
              {documents.length > 0 && (
                <div className="mt-3 border-t border-line pt-3">
                  <div className="mb-1 text-xs font-medium uppercase tracking-wider text-muted">
                    Uploaded Documents
                  </div>
                  <ul className="space-y-1 text-xs">
                    {documents.map((d) => (
                      <li key={d.id}>
                        <a
                          href={d.url}
                          target="_blank"
                          className="text-brand hover:underline"
                        >
                          {d.name}
                        </a>{" "}
                        <span className="text-muted">({d.type})</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

function Chip({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-xl border border-line bg-background/40 px-4 py-3">
      <div className="mb-0.5 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted">
        {icon}
        {label}
      </div>
      <div className="truncate text-sm font-medium text-foreground">
        {value}
      </div>
    </div>
  );
}
