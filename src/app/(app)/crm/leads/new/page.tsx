import { requirePermission } from "@/lib/session";
import { LEAD_SOURCES } from "@/lib/crm";
import { PageHeader, Card, Input, Select, Textarea, Field, Button } from "@/components/ui";
import { createLead } from "../actions";

export default async function NewLeadPage() {
  await requirePermission("crm.leads.create");

  return (
    <div className="max-w-3xl">
      <PageHeader title="New Lead" subtitle="Capture a travel inquiry" />
      <Card>
        <form action={createLead} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Contact Name *">
            <Input name="contactName" required />
          </Field>
          <Field label="Email">
            <Input name="email" type="email" />
          </Field>
          <Field label="Phone">
            <Input name="phone" />
          </Field>
          <Field label="City">
            <Input name="city" />
          </Field>
          <Field label="Source">
            <Select name="source">
              {LEAD_SOURCES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Destination Interest">
            <Input name="destinationInterest" placeholder="e.g. Switzerland, Paris" />
          </Field>
          <Field label="Travel Dates">
            <Input name="travelDates" placeholder="e.g. 2026-09-10 to 2026-09-18" />
          </Field>
          <Field label="Budget Range">
            <Input name="budgetRange" placeholder="e.g. INR 8-10L" />
          </Field>
          <Field label="Adults">
            <Input name="paxAdults" type="number" defaultValue={2} min={1} />
          </Field>
          <Field label="Children">
            <Input name="paxChildren" type="number" defaultValue={0} min={0} />
          </Field>
          <Field label="Infants">
            <Input name="paxInfants" type="number" defaultValue={0} min={0} />
          </Field>
          <Field label="Accommodation Preference">
            <Input name="accommodationPref" />
          </Field>
          <div className="sm:col-span-2">
            <Field label="Special Requirements">
              <Textarea name="specialRequirements" rows={2} />
            </Field>
          </div>
          <div className="sm:col-span-2">
            <Field label="Notes">
              <Textarea name="notes" rows={3} />
            </Field>
          </div>
          <div className="sm:col-span-2">
            <Button type="submit">Create Lead</Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
