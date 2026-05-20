import { notFound } from "next/navigation";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requirePermission, can } from "@/lib/session";
import {
  BOOKING_STAGES,
  BOOKING_LABEL,
  CHECKLIST_ITEMS,
} from "@/lib/ops";
import {
  PageHeader,
  Card,
  Input,
  Select,
  Field,
  Button,
  Badge,
} from "@/components/ui";
import {
  setBookingStatus,
  setBookingDates,
  toggleChecklist,
  generateChecklistTasks,
  logVendorCost,
} from "../actions";
import {
  SupplierBookingsCard,
  type SupplierRow,
} from "@/components/supplier-bookings-card";
import {
  saveSupplierBooking,
  deleteSupplierBooking,
  setSupplierStatus,
  issuePo,
  generateSupplierRowsFromItinerary,
  recordVendorPayment,
} from "../supplier-actions";

export default async function BookingDetail({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  await requirePermission("operations.view");

  const b = await prisma.booking.findUnique({
    where: { id },
    include: {
      lead: true,
      tasks: { orderBy: { createdAt: "asc" } },
      supplierBookings: { orderBy: { createdAt: "asc" } },
    },
  });
  if (!b) notFound();

  const canEdit = await can("operations.edit");
  let cl: Record<string, boolean> = {};
  try {
    cl = b.checklist ? JSON.parse(b.checklist) : {};
  } catch {}

  const supplierRows: SupplierRow[] = b.supplierBookings.map((s) => ({
    id: s.id,
    service: s.service,
    supplierName: s.supplierName,
    contactPerson: s.contactPerson,
    contactEmail: s.contactEmail,
    contactPhone: s.contactPhone,
    confirmationNumber: s.confirmationNumber,
    status: s.status,
    fromDate: s.fromDate ? s.fromDate.toISOString() : null,
    toDate: s.toDate ? s.toDate.toISOString() : null,
    sellPrice: s.sellPrice,
    costPrice: s.costPrice,
    notes: s.notes,
    poNumber: s.poNumber,
    poIssuedAt: s.poIssuedAt ? s.poIssuedAt.toISOString() : null,
    paidToVendor: s.paidToVendor,
    paidAt: s.paidAt ? s.paidAt.toISOString() : null,
  }));
  const saveSupplierAction = saveSupplierBooking.bind(null, id);
  const deleteSupplierAction = deleteSupplierBooking.bind(null, id);
  const setSupplierStatusAction = setSupplierStatus.bind(null, id);
  const issuePoAction = issuePo.bind(null, id);
  const generateFromItineraryAction = generateSupplierRowsFromItinerary.bind(
    null,
    id,
  );
  const payVendorActionBound = recordVendorPayment.bind(null, id);

  return (
    <div>
      <PageHeader
        title={b.lead?.contactName ?? "Booking"}
        subtitle={`${b.lead?.destinationInterest ?? "Trip"} fulfilment`}
        action={
          <Badge color="amber">
            {BOOKING_LABEL[b.status] ?? b.status}
          </Badge>
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Card>
            <div className="mb-3 text-sm font-semibold text-zinc-700">
              Status Pipeline
            </div>
            <div className="flex flex-wrap gap-2">
              {BOOKING_STAGES.map((st) => (
                <form
                  key={st}
                  action={
                    canEdit
                      ? setBookingStatus.bind(null, id, st)
                      : undefined
                  }
                >
                  <button
                    disabled={!canEdit || b.status === st}
                    className={`rounded-full px-3 py-1 text-xs ${
                      b.status === st
                        ? "bg-brand text-white"
                        : "border border-zinc-300 bg-white text-zinc-600 hover:bg-zinc-50"
                    }`}
                  >
                    {BOOKING_LABEL[st]}
                  </button>
                </form>
              ))}
            </div>
          </Card>

          {canEdit && (
            <SupplierBookingsCard
              rows={supplierRows}
              saveAction={saveSupplierAction}
              deleteAction={deleteSupplierAction}
              confirmAction={setSupplierStatusAction}
              issuePoAction={issuePoAction}
              generateFromItineraryAction={generateFromItineraryAction}
              payVendorAction={payVendorActionBound}
            />
          )}

          <Card>
            <div className="mb-3 flex items-center justify-between">
              <div className="text-sm font-semibold text-zinc-700">
                Tasks ({b.tasks.length})
              </div>
              {canEdit && b.tasks.length === 0 && (
                <form action={generateChecklistTasks.bind(null, id)}>
                  <Button type="submit" size="sm" variant="secondary">
                    Generate from checklist
                  </Button>
                </form>
              )}
            </div>
            {b.tasks.length === 0 ? (
              <p className="text-sm text-zinc-400">No tasks.</p>
            ) : (
              <ul className="space-y-1 text-sm">
                {b.tasks.map((t) => (
                  <li
                    key={t.id}
                    className="flex justify-between border-b border-zinc-100 py-1"
                  >
                    <span>{t.title}</span>
                    <Badge
                      color={t.status === "done" ? "green" : "gray"}
                    >
                      {t.status}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
            <Link
              href="/tasks"
              className="mt-2 inline-block text-xs text-brand hover:underline"
            >
              Open task board →
            </Link>
          </Card>

          {canEdit && (
            <Card>
              <div className="mb-3 text-sm font-semibold text-zinc-700">
                Trip Dates
              </div>
              <form
                action={setBookingDates.bind(null, id)}
                className="flex flex-wrap items-end gap-3"
              >
                <Field label="Departure">
                  <Input
                    name="departureDate"
                    type="date"
                    defaultValue={
                      b.departureDate
                        ? new Date(b.departureDate)
                            .toISOString()
                            .slice(0, 10)
                        : ""
                    }
                  />
                </Field>
                <Field label="Return">
                  <Input
                    name="returnDate"
                    type="date"
                    defaultValue={
                      b.returnDate
                        ? new Date(b.returnDate).toISOString().slice(0, 10)
                        : ""
                    }
                  />
                </Field>
                <Button type="submit" size="sm">
                  Save
                </Button>
              </form>
            </Card>
          )}

          {canEdit && (
            <Card>
              <div className="mb-3 text-sm font-semibold text-zinc-700">
                Vendor Coordination
              </div>
              <form
                action={logVendorCost.bind(null, id)}
                className="grid grid-cols-1 gap-3 sm:grid-cols-4"
              >
                <Field label="Vendor">
                  <Input name="vendor" />
                </Field>
                <Field label="Cost (INR)">
                  <Input name="cost" type="number" step="0.01" />
                </Field>
                <Field label="Confirmation">
                  <Select name="confirmation">
                    <option value="pending">Pending</option>
                    <option value="confirmed">Confirmed</option>
                    <option value="waitlisted">Waitlisted</option>
                  </Select>
                </Field>
                <div className="flex items-end">
                  <Button type="submit" size="sm">
                    Log
                  </Button>
                </div>
              </form>
            </Card>
          )}
        </div>

        <div>
          <Card>
            <div className="mb-3 text-sm font-semibold text-zinc-700">
              Fulfilment Checklist
            </div>
            <ul className="space-y-2">
              {CHECKLIST_ITEMS.map((c) => (
                <li key={c}>
                  <form action={toggleChecklist.bind(null, id, c)}>
                    <button
                      disabled={!canEdit}
                      className="flex w-full items-center gap-2 text-left text-sm capitalize text-zinc-700"
                    >
                      <span
                        className={`inline-flex h-4 w-4 items-center justify-center rounded border ${
                          cl[c]
                            ? "border-green-500 bg-green-500 text-white"
                            : "border-zinc-300"
                        }`}
                      >
                        {cl[c] ? "✓" : ""}
                      </span>
                      {c}
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}
