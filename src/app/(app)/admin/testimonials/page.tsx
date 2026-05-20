import { requirePermission } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { seedDefaultTestimonials } from "@/lib/policies";
import {
  PageHeader,
  Card,
  Input,
  Field,
  Textarea,
  Select,
  Button,
} from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import {
  createTestimonial,
  updateTestimonial,
  deleteTestimonial,
} from "./actions";

export default async function TestimonialsAdminPage() {
  await requirePermission("admin.system");
  await seedDefaultTestimonials();
  const items = await prisma.testimonial.findMany({
    orderBy: { sortOrder: "asc" },
  });

  return (
    <div className="max-w-3xl">
      <PageHeader
        title="Testimonials"
        subtitle="Shown on the closing page of every itinerary PDF."
      />

      <Card>
        <form action={createTestimonial} className="space-y-3">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <Field label="Client name">
              <Input name="clientName" required />
            </Field>
            <Field label="Source">
              <Select name="source" defaultValue="google">
                <option value="google">Google</option>
                <option value="tripadvisor">TripAdvisor</option>
                <option value="instagram">Instagram</option>
                <option value="direct">Direct</option>
              </Select>
            </Field>
            <Field label="Rating (1-5)">
              <Input name="rating" type="number" min={1} max={5} defaultValue={5} />
            </Field>
            <Field label="Photo URL (optional)">
              <Input name="photoUrl" />
            </Field>
          </div>
          <Field label="Body">
            <Textarea name="body" rows={3} required />
          </Field>
          <SubmitButton>Add testimonial</SubmitButton>
        </form>
      </Card>

      <div className="mt-6 space-y-3">
        {items.map((t) => (
          <Card key={t.id}>
            <form action={updateTestimonial} className="space-y-3">
              <input type="hidden" name="id" value={t.id} />
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <Field label="Client name">
                  <Input name="clientName" defaultValue={t.clientName} />
                </Field>
                <Field label="Source">
                  <Input name="source" defaultValue={t.source ?? ""} />
                </Field>
                <Field label="Rating">
                  <Input
                    name="rating"
                    type="number"
                    min={1}
                    max={5}
                    defaultValue={t.rating}
                  />
                </Field>
                <Field label="Sort order">
                  <Input
                    name="sortOrder"
                    type="number"
                    defaultValue={t.sortOrder}
                  />
                </Field>
              </div>
              <Field label="Body">
                <Textarea name="body" rows={3} defaultValue={t.body} />
              </Field>
              <div className="flex items-center gap-3">
                <label className="text-sm">
                  <input
                    type="checkbox"
                    name="isActive"
                    defaultChecked={t.isActive}
                    className="mr-1"
                  />
                  Active
                </label>
                <SubmitButton>Save</SubmitButton>
              </div>
            </form>
            <form action={deleteTestimonial} className="mt-2">
              <input type="hidden" name="id" value={t.id} />
              <Button type="submit" size="sm" variant="secondary">
                Delete
              </Button>
            </form>
          </Card>
        ))}
      </div>
    </div>
  );
}
