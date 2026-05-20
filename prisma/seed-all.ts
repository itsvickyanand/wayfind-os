/**
 * One-shot seeder for a fresh database. Runs every individual seed/backfill
 * in the right order. Use this when bringing up a new Postgres (local docker
 * or Neon).
 *
 *   npx tsx prisma/seed-all.ts
 *
 * Requires DATABASE_URL to point at the target DB.
 */
import { execSync } from "node:child_process";

const steps = [
  "prisma/seed.ts",              // core seed: users, roles, masters, demo data
  "prisma/seed-bali-andaman.ts", // Bali + Andaman catalogue (Hotels + Activities)
  "prisma/seed-imagery.ts",      // image URL backfill on masters
  "prisma/backfill-subareas.ts", // subArea tags on hotels + activities
  "prisma/seed-brand.ts",        // brand preset, T&Cs, testimonials
  "prisma/seed-itineraries.ts",  // pre-generated demo itineraries + quotations
];

(async () => {
  for (const step of steps) {
    console.log(`\n▶ ${step}`);
    try {
      execSync(`npx tsx ${step}`, { stdio: "inherit" });
    } catch (err) {
      console.error(`✗ ${step} failed`);
      throw err;
    }
  }
  console.log("\n✓ All seed steps complete.");
})();
