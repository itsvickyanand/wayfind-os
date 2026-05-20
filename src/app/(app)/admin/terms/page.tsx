import { requirePermission } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { seedDefaultPolicies } from "@/lib/policies";
import { PageHeader, Card, Input, Field, Textarea } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { savePolicy, restoreDefaults } from "./actions";

export default async function TermsAdminPage() {
  await requirePermission("admin.system");
  await seedDefaultPolicies();
  const policies = await prisma.policyDocument.findMany({
    orderBy: { sortOrder: "asc" },
  });

  return (
    <div className="max-w-3xl">
      <PageHeader
        title="Terms & Conditions"
        subtitle="Editable policy sections rendered on every itinerary PDF. Defaults are sourced verbatim from the WayFind reference document."
      />

      <Card>
        <form action={restoreDefaults}>
          <p className="mb-3 text-sm text-muted">
            Reset any section back to the WayFind default text.
          </p>
          <SubmitButton variant="secondary">Restore all defaults</SubmitButton>
        </form>
      </Card>

      <div className="mt-6 space-y-4">
        {policies.map((p) => (
          <Card key={p.id}>
            <form action={savePolicy} className="space-y-3">
              <input type="hidden" name="id" value={p.id} />
              <Field label="Section title">
                <Input name="title" defaultValue={p.title} />
              </Field>
              <Field label="Sort order">
                <Input
                  name="sortOrder"
                  type="number"
                  defaultValue={p.sortOrder}
                />
              </Field>
              <Field label={`Body (key: ${p.key})`}>
                <Textarea name="body" rows={10} defaultValue={p.body} />
              </Field>
              <div className="flex items-center gap-3">
                <label className="text-sm">
                  <input
                    type="checkbox"
                    name="isActive"
                    defaultChecked={p.isActive}
                    className="mr-1"
                  />
                  Active (included in PDF)
                </label>
                <SubmitButton>Save section</SubmitButton>
              </div>
            </form>
          </Card>
        ))}
      </div>
    </div>
  );
}
