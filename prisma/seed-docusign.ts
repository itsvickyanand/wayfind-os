/**
 * One-shot DocuSign credential seeder. Upserts the SystemSetting rows the
 * /admin/settings → DocuSign block exposes — useful when you want the keys
 * loaded into the live DB without typing them through the UI.
 *
 * Usage (do NOT commit any of these values to the repo):
 *
 *   DATABASE_URL='postgresql://...neon.tech/neondb?sslmode=require' \
 *   DS_INTEGRATION_KEY='<your-integration-key-guid>'    \
 *   DS_USER_ID='<your-impersonation-user-guid>'         \
 *   DS_ACCOUNT_ID='<your-api-account-guid>'             \
 *   DS_BASE_URI='https://demo.docusign.net'             \
 *   DS_OAUTH_HOST='account-d.docusign.net'              \
 *   DS_PRIVATE_KEY_FILE='/absolute/path/to/private.pem' \
 *   npx tsx prisma/seed-docusign.ts
 *
 * If you don't have a separate .pem file, run with DS_PRIVATE_KEY containing
 * the full PEM (newlines escaped as \n).
 */
import { PrismaClient } from "@prisma/client";
import fs from "node:fs";

const p = new PrismaClient();

const KEYS = {
  integration_key: "docusign_integration_key",
  user_id: "docusign_user_id",
  account_id: "docusign_account_id",
  base_uri: "docusign_base_uri",
  oauth_host: "docusign_oauth_host",
  private_key: "docusign_private_key",
} as const;

async function set(key: string, value: string | undefined | null) {
  if (!value) {
    console.log(`  · ${key}: skipped (no value)`);
    return;
  }
  await p.systemSetting.upsert({
    where: { key },
    update: { value },
    create: { key, value },
  });
  const masked =
    key === KEYS.private_key
      ? `${value.slice(0, 32)}…${value.slice(-32)}`
      : value;
  console.log(`  ✓ ${key} = ${masked}`);
}

async function loadPrivateKey(): Promise<string | undefined> {
  if (process.env.DS_PRIVATE_KEY_FILE) {
    return fs.readFileSync(process.env.DS_PRIVATE_KEY_FILE, "utf8");
  }
  if (process.env.DS_PRIVATE_KEY) {
    // Allow either literal newlines or escaped \n in the env var.
    return process.env.DS_PRIVATE_KEY.replace(/\\n/g, "\n");
  }
  return undefined;
}

async function main() {
  console.log("Upserting DocuSign SystemSetting rows…");
  await set(KEYS.integration_key, process.env.DS_INTEGRATION_KEY);
  await set(KEYS.user_id, process.env.DS_USER_ID);
  await set(KEYS.account_id, process.env.DS_ACCOUNT_ID);
  await set(KEYS.base_uri, process.env.DS_BASE_URI);
  await set(
    KEYS.oauth_host,
    process.env.DS_OAUTH_HOST || "account-d.docusign.net",
  );
  await set(KEYS.private_key, await loadPrivateKey());
  console.log("Done.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => p.$disconnect());
