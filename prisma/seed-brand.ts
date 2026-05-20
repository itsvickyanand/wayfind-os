import { PrismaClient } from "@prisma/client";
import { seedDefaultPolicies, seedDefaultTestimonials } from "../src/lib/policies";
import { applyBrandPreset } from "../src/lib/brand";

const prisma = new PrismaClient();

async function main() {
  console.log("→ Applying WayFind brand preset (default)…");
  await applyBrandPreset("wayfind");

  console.log("→ Seeding default policies (T&Cs)…");
  await seedDefaultPolicies();

  console.log("→ Seeding default testimonials…");
  await seedDefaultTestimonials();

  console.log("✓ Brand + policies + testimonials seeded.");
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
