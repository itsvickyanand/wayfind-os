"use client";

import { useState } from "react";
import { Input, Select, Field, Button } from "@/components/ui";

export function ManualInvoiceForm({
  leads,
  action,
}: {
  leads: { id: string; label: string }[];
  action: (formData: FormData) => Promise<void>;
}) {
  const [open, setOpen] = useState(false);

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="inline-flex items-center rounded-md bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-dark"
      >
        + Manual invoice
      </button>
    );
  }

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm"
      onClick={() => setOpen(false)}
    >
      <div
        className="w-full max-w-xl rounded-2xl border border-line bg-surface p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted">
              Issue manually
            </div>
            <div className="font-display text-xl font-semibold">
              New invoice / proforma / credit note
            </div>
          </div>
          <button
            onClick={() => setOpen(false)}
            className="rounded-md p-1.5 text-muted hover:text-foreground"
          >
            ✕
          </button>
        </div>
        <form
          action={async (fd) => {
            await action(fd);
            setOpen(false);
          }}
          className="space-y-3"
        >
          <Field label="Lead *">
            <Select name="leadId" required>
              {leads.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Kind *">
            <Select name="kind" defaultValue="invoice">
              <option value="invoice">Tax Invoice</option>
              <option value="proforma">Proforma Invoice</option>
              <option value="credit">Credit Note (negative)</option>
            </Select>
          </Field>
          <Field label="Description *">
            <Input
              name="description"
              required
              placeholder="Visa assistance fee · Custom concierge service · …"
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Amount (₹, taxable value)">
              <Input
                name="amount"
                type="number"
                step="0.01"
                required
                defaultValue={0}
              />
            </Field>
            <Field label="GST rate (%)">
              <Input name="gstRate" type="number" step="0.1" defaultValue={5} />
            </Field>
            <Field label="Currency">
              <Select name="currency" defaultValue="INR">
                <option value="INR">INR</option>
                <option value="USD">USD</option>
                <option value="EUR">EUR</option>
                <option value="GBP">GBP</option>
                <option value="AED">AED</option>
                <option value="SGD">SGD</option>
              </Select>
            </Field>
            <Field label="FX from INR">
              <Input
                name="fxRate"
                type="number"
                step="0.0001"
                defaultValue={1}
              />
            </Field>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" size="sm">
              Create
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
