import { requirePermission } from "@/lib/session";
import { getBrand, BRAND_PRESETS } from "@/lib/brand";
import { PageHeader, Card, Input, Field, Textarea, Select } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { saveBrand, applyPreset } from "./actions";

export default async function BrandAdminPage() {
  await requirePermission("admin.system");
  const brand = await getBrand();

  return (
    <div className="max-w-3xl">
      <PageHeader
        title="Brand Identity"
        subtitle="Drives every PDF, portal page, invite, and AI prompt. Switch presets or override individual fields."
      />

      <Card>
        <form action={applyPreset} className="mb-6 flex items-end gap-3">
          <Field label="Brand preset (active)">
            <Select name="preset" defaultValue={brand.active}>
              {Object.entries(BRAND_PRESETS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.name}
                </option>
              ))}
              <option value="custom">Custom (current overrides)</option>
            </Select>
          </Field>
          <SubmitButton>Apply preset</SubmitButton>
        </form>

        <form action={saveBrand} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Field label="Display name">
              <Input name="name" defaultValue={brand.name} />
            </Field>
            <Field label="Legal name (used in T&Cs + PDF header)">
              <Input name="legalName" defaultValue={brand.legalName} />
            </Field>
            <Field label="Tagline">
              <Input name="tagline" defaultValue={brand.tagline} />
            </Field>
            <Field label="Trip ID prefix">
              <Input name="tripIdPrefix" defaultValue={brand.tripIdPrefix} />
            </Field>
            <Field label="Website">
              <Input name="website" defaultValue={brand.website} />
            </Field>
            <Field label="Instagram handle">
              <Input name="instagram" defaultValue={brand.instagram} />
            </Field>
            <Field label="Primary email">
              <Input name="email" defaultValue={brand.email} />
            </Field>
            <Field label="Primary phone">
              <Input name="phone" defaultValue={brand.phone} />
            </Field>
            <Field label="Primary colour (hex)">
              <Input name="primaryColor" defaultValue={brand.primaryColor} />
            </Field>
            <Field label="Accent colour (hex)">
              <Input name="accentColor" defaultValue={brand.accentColor} />
            </Field>
            <Field label="Season label (PDF header bar)">
              <Input name="seasonLabel" defaultValue={brand.seasonLabel} />
            </Field>
            <Field label="Logo URL (optional)">
              <Input name="logoUrl" defaultValue={brand.logoUrl ?? ""} />
            </Field>
          </div>

          <Field label="Offices (JSON: [{label, addressLines: []}])">
            <Textarea
              name="offices"
              rows={5}
              defaultValue={JSON.stringify(brand.offices, null, 2)}
            />
          </Field>

          <Field label="Awards (JSON: [{label, count, source}])">
            <Textarea
              name="awards"
              rows={4}
              defaultValue={JSON.stringify(brand.awards, null, 2)}
            />
          </Field>

          <Field label="Default Wayfinder (JSON: {name, phone}) — fallback when lead has no owner">
            <Textarea
              name="defaultWayfinder"
              rows={3}
              defaultValue={JSON.stringify(brand.defaultWayfinder ?? null, null, 2)}
            />
          </Field>

          <SubmitButton>Save brand</SubmitButton>
        </form>
      </Card>
    </div>
  );
}
