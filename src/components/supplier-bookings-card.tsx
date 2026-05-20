"use client";

import { useState } from "react";
import {
  Briefcase,
  Plus,
  Edit2,
  Trash2,
  Check,
  FileText,
} from "lucide-react";
import { Input, Select, Field, Button, Card, Badge } from "@/components/ui";

export type SupplierRow = {
  id: string;
  service: string;
  supplierName: string;
  contactPerson: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  confirmationNumber: string | null;
  status: string;
  fromDate: string | null;
  toDate: string | null;
  sellPrice: number;
  costPrice: number;
  notes: string | null;
  poNumber: string | null;
  poIssuedAt: string | null;
  paidToVendor: number;
  paidAt: string | null;
};

const STATUS_TONE: Record<string, "amber" | "green" | "red" | "blue"> = {
  pending: "amber",
  waitlisted: "amber",
  confirmed: "green",
  cancelled: "red",
};

const inr = (n: number) => "₹" + Math.round(n).toLocaleString("en-IN");

export function SupplierBookingsCard({
  rows,
  saveAction,
  deleteAction,
  confirmAction,
  issuePoAction,
  generateFromItineraryAction,
  payVendorAction,
}: {
  rows: SupplierRow[];
  saveAction: (formData: FormData) => Promise<void>;
  deleteAction: (id: string) => Promise<void>;
  confirmAction: (id: string, status: string) => Promise<void>;
  issuePoAction: (id: string) => Promise<void>;
  generateFromItineraryAction?: () => Promise<void>;
  payVendorAction?: (id: string, formData: FormData) => Promise<void>;
}) {
  const [editing, setEditing] = useState<SupplierRow | null>(null);
  const [open, setOpen] = useState(false);
  const [payingId, setPayingId] = useState<string | null>(null);

  function start(r: SupplierRow | null) {
    setEditing(r);
    setOpen(true);
  }
  function cancel() {
    setEditing(null);
    setOpen(false);
  }

  const totalSell = rows.reduce((s, r) => s + r.sellPrice, 0);
  const totalCost = rows.reduce((s, r) => s + r.costPrice, 0);
  const totalPaid = rows.reduce((s, r) => s + (r.paidToVendor ?? 0), 0);
  const totalDue = Math.max(0, totalCost - totalPaid);
  const margin = totalSell - totalCost;
  const marginPct = totalSell > 0 ? Math.round((margin / totalSell) * 100) : 0;

  return (
    <Card>
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-muted">
          <Briefcase className="h-3.5 w-3.5" />
          Supplier confirmations
        </div>
        <div className="flex items-center gap-2">
          {generateFromItineraryAction && (
            <form
              action={async () => {
                await generateFromItineraryAction();
              }}
            >
              <Button type="submit" size="sm" variant="ghost">
                Generate from itinerary
              </Button>
            </form>
          )}
          <Button onClick={() => start(null)} size="sm" variant="secondary">
            <Plus className="h-3 w-3" /> Log
          </Button>
        </div>
      </div>

      {rows.length === 0 ? (
        <p className="text-xs text-muted">
          No supplier bookings yet. Log each hotel / transfer / activity
          confirmation as it comes in.
        </p>
      ) : (
        <>
          <ul className="space-y-2">
            {rows.map((r) => (
              <li
                key={r.id}
                className="rounded-xl border border-line bg-background/40 p-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-sm font-medium text-foreground">
                      <span className="capitalize text-muted">
                        {r.service}
                      </span>
                      <span>·</span>
                      <span>{r.supplierName}</span>
                      <Badge color={STATUS_TONE[r.status] ?? "gray"}>
                        {r.status}
                      </Badge>
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-muted">
                      {r.confirmationNumber && (
                        <span>Conf #{r.confirmationNumber}</span>
                      )}
                      {r.fromDate && (
                        <span>
                          {new Date(r.fromDate).toLocaleDateString("en-IN")}
                          {r.toDate &&
                            ` → ${new Date(r.toDate).toLocaleDateString("en-IN")}`}
                        </span>
                      )}
                      {r.contactPerson && <span>· {r.contactPerson}</span>}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-3 text-[11px]">
                      <span className="text-muted">
                        Sell {inr(r.sellPrice)}
                      </span>
                      <span className="text-muted">
                        Cost {inr(r.costPrice)}
                      </span>
                      <span
                        className={
                          r.sellPrice - r.costPrice >= 0
                            ? "text-green-700"
                            : "text-red-600"
                        }
                      >
                        Margin {inr(r.sellPrice - r.costPrice)}
                      </span>
                      <span
                        className={
                          r.paidToVendor >= r.costPrice && r.costPrice > 0
                            ? "text-green-700"
                            : r.paidToVendor > 0
                              ? "text-amber-700"
                              : "text-muted"
                        }
                      >
                        Paid to vendor {inr(r.paidToVendor)}
                        {r.costPrice > r.paidToVendor && r.costPrice > 0 && (
                          <span className="text-muted">
                            {" "}
                            (₹
                            {Math.round(
                              r.costPrice - r.paidToVendor,
                            ).toLocaleString("en-IN")}{" "}
                            due)
                          </span>
                        )}
                      </span>
                    </div>
                    {r.notes && (
                      <div className="mt-1 text-[11px] text-muted">
                        {r.notes}
                      </div>
                    )}
                    {r.poNumber && (
                      <div className="mt-1 inline-flex items-center gap-1 rounded-md bg-brand-tint/40 px-2 py-0.5 text-[11px] font-medium text-brand">
                        <FileText className="h-3 w-3" />
                        PO {r.poNumber}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    {r.poNumber ? (
                      <a
                        href={`/api/pdf/po/${r.id}`}
                        target="_blank"
                        rel="noreferrer"
                        title="Open PO PDF"
                        className="rounded-md p-1.5 text-muted hover:text-brand"
                      >
                        <FileText className="h-3.5 w-3.5" />
                      </a>
                    ) : (
                      <button
                        onClick={() => issuePoAction(r.id)}
                        title="Issue PO"
                        className="rounded-md border border-line bg-surface px-2 py-1 text-[10px] font-medium text-brand hover:bg-brand-tint/30"
                      >
                        Issue PO
                      </button>
                    )}
                    {payVendorAction && (
                      <button
                        onClick={() =>
                          setPayingId(payingId === r.id ? null : r.id)
                        }
                        title="Record payment to vendor"
                        className="rounded-md border border-line bg-surface px-2 py-1 text-[10px] font-medium text-muted hover:text-foreground"
                      >
                        Pay
                      </button>
                    )}
                    {r.status !== "confirmed" && (
                      <button
                        onClick={() => confirmAction(r.id, "confirmed")}
                        title="Mark confirmed"
                        className="rounded-md p-1.5 text-muted hover:text-green-600"
                      >
                        <Check className="h-3.5 w-3.5" />
                      </button>
                    )}
                    <button
                      onClick={() => start(r)}
                      className="rounded-md p-1.5 text-muted hover:text-brand"
                      title="Edit"
                    >
                      <Edit2 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => {
                        if (confirm(`Remove ${r.supplierName}?`))
                          deleteAction(r.id);
                      }}
                      className="rounded-md p-1.5 text-muted hover:text-red-600"
                      title="Remove"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                {payVendorAction && payingId === r.id && (
                  <form
                    action={async (fd) => {
                      await payVendorAction(r.id, fd);
                      setPayingId(null);
                    }}
                    className="mt-2 flex flex-wrap items-end gap-2 border-t border-line pt-2 text-xs"
                  >
                    <Field label={`Pay to ${r.supplierName}`}>
                      <Input
                        name="amount"
                        type="number"
                        step="0.01"
                        min={0}
                        defaultValue={Math.max(
                          0,
                          r.costPrice - r.paidToVendor,
                        )}
                      />
                    </Field>
                    <Button type="submit" size="sm">
                      Record
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={() => setPayingId(null)}
                    >
                      Cancel
                    </Button>
                  </form>
                )}
              </li>
            ))}
          </ul>
          <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl border border-line bg-background/40 px-3 py-2 text-xs sm:grid-cols-5">
            <div>
              <div className="text-[10px] uppercase tracking-wider text-muted">
                Sell
              </div>
              <div className="font-medium">{inr(totalSell)}</div>
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-wider text-muted">
                Cost
              </div>
              <div className="font-medium">{inr(totalCost)}</div>
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-wider text-muted">
                Paid to vendors
              </div>
              <div className="font-medium text-green-700">
                {inr(totalPaid)}
              </div>
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-wider text-muted">
                Due to vendors
              </div>
              <div
                className={`font-medium ${
                  totalDue > 0 ? "text-amber-700" : "text-muted"
                }`}
              >
                {inr(totalDue)}
              </div>
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-wider text-muted">
                Margin
              </div>
              <div
                className={`font-medium ${margin >= 0 ? "text-green-700" : "text-red-600"}`}
              >
                {inr(margin)}{" "}
                <span className="text-[10px] text-muted">({marginPct}%)</span>
              </div>
            </div>
          </div>
        </>
      )}

      {open && (
        <form
          action={async (fd) => {
            await saveAction(fd);
            cancel();
          }}
          className="mt-4 rounded-xl border border-line bg-background/40 p-4"
        >
          <div className="mb-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-muted">
            {editing ? `Edit ${editing.supplierName}` : "New supplier booking"}
          </div>
          {editing && <input type="hidden" name="__id" value={editing.id} />}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Service *">
              <Select
                name="service"
                defaultValue={editing?.service ?? "hotel"}
              >
                <option value="hotel">Hotel</option>
                <option value="transport">Transport</option>
                <option value="activity">Activity</option>
                <option value="visa">Visa</option>
                <option value="insurance">Insurance</option>
                <option value="other">Other</option>
              </Select>
            </Field>
            <Field label="Supplier name *">
              <Input
                name="supplierName"
                required
                defaultValue={editing?.supplierName ?? ""}
                placeholder="Four Seasons Sayan"
              />
            </Field>
            <Field label="Contact person">
              <Input
                name="contactPerson"
                defaultValue={editing?.contactPerson ?? ""}
              />
            </Field>
            <Field label="Status">
              <Select name="status" defaultValue={editing?.status ?? "pending"}>
                <option value="pending">Pending</option>
                <option value="waitlisted">Waitlisted</option>
                <option value="confirmed">Confirmed</option>
                <option value="cancelled">Cancelled</option>
              </Select>
            </Field>
            <Field label="Contact email">
              <Input
                name="contactEmail"
                type="email"
                defaultValue={editing?.contactEmail ?? ""}
              />
            </Field>
            <Field label="Contact phone">
              <Input
                name="contactPhone"
                defaultValue={editing?.contactPhone ?? ""}
              />
            </Field>
            <Field label="Confirmation number">
              <Input
                name="confirmationNumber"
                defaultValue={editing?.confirmationNumber ?? ""}
                placeholder="ABC123XYZ"
              />
            </Field>
            <div />
            <Field label="From date">
              <Input
                name="fromDate"
                type="date"
                defaultValue={editing?.fromDate?.slice(0, 10) ?? ""}
              />
            </Field>
            <Field label="To date">
              <Input
                name="toDate"
                type="date"
                defaultValue={editing?.toDate?.slice(0, 10) ?? ""}
              />
            </Field>
            <Field label="Sell price (₹)">
              <Input
                name="sellPrice"
                type="number"
                step="0.01"
                defaultValue={editing?.sellPrice ?? 0}
              />
            </Field>
            <Field label="Cost price (₹) — actual buy price">
              <Input
                name="costPrice"
                type="number"
                step="0.01"
                defaultValue={editing?.costPrice ?? 0}
              />
            </Field>
            <div className="sm:col-span-2">
              <Field label="Notes">
                <Input
                  name="notes"
                  defaultValue={editing?.notes ?? ""}
                  placeholder="Welcome flowers requested, late check-out 4 PM…"
                />
              </Field>
            </div>
          </div>
          <div className="mt-4 flex gap-2">
            <Button type="submit" size="sm">
              Save
            </Button>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={cancel}
            >
              Cancel
            </Button>
          </div>
        </form>
      )}
    </Card>
  );
}
