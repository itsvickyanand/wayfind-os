import { notFound } from "next/navigation";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requirePermission, can } from "@/lib/session";
import { STAGE_LABEL, stageColor } from "@/lib/crm";
import {
  PageHeader,
  Card,
  Table,
  Th,
  Td,
  Badge,
  EmptyState,
  Input,
  Select,
  Field,
  Button,
} from "@/components/ui";
import { updateClient } from "../actions";

function dateInput(d: Date | null | undefined) {
  if (!d) return "";
  try {
    return new Date(d).toISOString().slice(0, 10);
  } catch {
    return "";
  }
}

export default async function ClientDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  await requirePermission("crm.clients.view");

  const client = await prisma.client.findUnique({
    where: { id },
    include: {
      leads: { orderBy: { updatedAt: "desc" } },
      primary: true,
      members: { orderBy: { name: "asc" } },
    },
  });
  if (!client) notFound();

  const canEdit = await can("crm.clients.edit");
  const otherClients = canEdit
    ? await prisma.client.findMany({
        where: { id: { not: id } },
        select: { id: true, name: true },
        orderBy: { name: "asc" },
      })
    : [];

  const stats = [
    { label: "Total Leads", value: client.leads.length },
    { label: "Trips", value: client.tripCount },
    {
      label: "Total Revenue",
      value: `₹${client.totalRevenue.toLocaleString("en-IN")}`,
    },
    { label: "Loyalty Tier", value: client.loyaltyTier },
  ];

  return (
    <div>
      <PageHeader
        eyebrow="Client"
        title={client.name}
        subtitle={`${client.email ?? "—"} · ${client.phone ?? "—"} · ${
          client.city ?? "—"
        }`}
        action={
          client.primary ? (
            <Link
              href={`/crm/clients/${client.primary.id}`}
              className="rounded-lg border border-line bg-surface px-3 py-2 text-xs text-foreground hover:bg-zinc-50"
            >
              Linked to {client.primary.name} →
            </Link>
          ) : undefined
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {stats.map((s) => (
          <Card key={s.label}>
            <div className="text-xs font-medium uppercase tracking-wider text-muted">
              {s.label}
            </div>
            <div className="mt-1 font-display text-2xl font-semibold text-foreground">
              {s.value}
            </div>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <div className="mb-4 text-xs font-medium uppercase tracking-wider text-muted">
              Profile
            </div>
            <form
              action={updateClient.bind(null, id)}
              className="grid grid-cols-1 gap-4 sm:grid-cols-2"
            >
              <Field label="Name">
                <Input
                  name="name"
                  defaultValue={client.name}
                  disabled={!canEdit}
                />
              </Field>
              <Field label="Email">
                <Input
                  name="email"
                  defaultValue={client.email ?? ""}
                  disabled={!canEdit}
                />
              </Field>
              <Field label="Phone">
                <Input
                  name="phone"
                  defaultValue={client.phone ?? ""}
                  disabled={!canEdit}
                />
              </Field>
              <Field label="City">
                <Input
                  name="city"
                  defaultValue={client.city ?? ""}
                  disabled={!canEdit}
                />
              </Field>
              <Field label="Birthday">
                <Input
                  name="birthday"
                  type="date"
                  defaultValue={dateInput(client.birthday)}
                  disabled={!canEdit}
                />
              </Field>
              <Field label="Anniversary">
                <Input
                  name="anniversary"
                  type="date"
                  defaultValue={dateInput(client.anniversary)}
                  disabled={!canEdit}
                />
              </Field>
              <Field label="Loyalty Tier">
                <Select
                  name="loyaltyTier"
                  defaultValue={client.loyaltyTier}
                  disabled={!canEdit}
                >
                  <option value="standard">standard</option>
                  <option value="silver">silver</option>
                  <option value="gold">gold</option>
                  <option value="platinum">platinum</option>
                </Select>
              </Field>
              {canEdit && (
                <Field label="Linked to family of">
                  <Select
                    name="primaryClientId"
                    defaultValue={client.primaryClientId ?? ""}
                  >
                    <option value="">— None (this is primary) —</option>
                    {otherClients.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </Select>
                </Field>
              )}
              {canEdit && (
                <div className="sm:col-span-2">
                  <Button type="submit">Save</Button>
                </div>
              )}
            </form>
          </Card>

          <Card>
            <div className="mb-4 text-xs font-medium uppercase tracking-wider text-muted">
              Trip History &amp; Inquiries
            </div>
            {client.leads.length === 0 ? (
              <EmptyState>No linked leads.</EmptyState>
            ) : (
              <Table>
                <thead>
                  <tr>
                    <Th>Destination</Th>
                    <Th>Travel Dates</Th>
                    <Th>Stage</Th>
                  </tr>
                </thead>
                <tbody>
                  {client.leads.map((l) => (
                    <tr key={l.id} className="hover:bg-zinc-50">
                      <Td>
                        <Link
                          href={`/crm/leads/${l.id}`}
                          className="font-medium text-brand hover:underline"
                        >
                          {l.destinationInterest ?? "—"}
                        </Link>
                      </Td>
                      <Td>{l.travelDates ?? "—"}</Td>
                      <Td>
                        <Badge color={stageColor(l.stage)}>
                          {STAGE_LABEL[l.stage] ?? l.stage}
                        </Badge>
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
          </Card>
        </div>

        <div className="space-y-4">
          {client.members.length > 0 && (
            <Card>
              <div className="mb-3 text-xs font-medium uppercase tracking-wider text-muted">
                Family Members
              </div>
              <ul className="space-y-1 text-sm">
                {client.members.map((m) => (
                  <li key={m.id}>
                    <Link
                      href={`/crm/clients/${m.id}`}
                      className="text-brand hover:underline"
                    >
                      {m.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          <Card>
            <div className="mb-3 text-xs font-medium uppercase tracking-wider text-muted">
              Important Dates
            </div>
            <ul className="space-y-1.5 text-sm">
              <li className="flex justify-between">
                <span className="text-muted">Birthday</span>
                <span>
                  {client.birthday
                    ? new Date(client.birthday).toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "long",
                      })
                    : "—"}
                </span>
              </li>
              <li className="flex justify-between">
                <span className="text-muted">Anniversary</span>
                <span>
                  {client.anniversary
                    ? new Date(client.anniversary).toLocaleDateString(
                        "en-IN",
                        { day: "numeric", month: "long" },
                      )
                    : "—"}
                </span>
              </li>
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}
