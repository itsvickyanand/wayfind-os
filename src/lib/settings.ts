import { prisma } from "@/lib/prisma";

export const SETTING_KEYS = {
  anthropicApiKey: "anthropic_api_key",
  anthropicModel: "anthropic_model",
  companyGstin: "company_gstin",
  invoicePrefix: "invoice_prefix",
  publicUrl: "public_url",
  whatsappProvider: "whatsapp_provider", // none | twilio | wati
  twilioSid: "twilio_sid",
  twilioToken: "twilio_token",
  twilioFrom: "twilio_from", // e.g. whatsapp:+14155238886
  watiBaseUrl: "wati_base_url", // e.g. https://live-server-12345.wati.io
  watiToken: "wati_token",
  // DocuSign (e-signature) — JWT grant flow
  docusignIntegrationKey: "docusign_integration_key", // a.k.a. client id
  docusignUserId: "docusign_user_id",                 // impersonation user GUID
  docusignAccountId: "docusign_account_id",           // API account GUID
  docusignBaseUri: "docusign_base_uri",               // e.g. https://demo.docusign.net
  docusignOauthHost: "docusign_oauth_host",           // account-d.docusign.net (demo) / account.docusign.net (prod)
  docusignPrivateKey: "docusign_private_key",         // PEM-encoded RSA private key
  docusignReturnUrl: "docusign_return_url",           // override return URL after signing (else PUBLIC_URL)
} as const;

export const DEFAULTS: Record<string, string> = {
  [SETTING_KEYS.anthropicModel]: "claude-opus-4-6",
  [SETTING_KEYS.invoicePrefix]: "WFT/2026-27",
  [SETTING_KEYS.whatsappProvider]: "none",
  [SETTING_KEYS.docusignOauthHost]: "account-d.docusign.com",
};

export async function getSetting(key: string): Promise<string | null> {
  const row = await prisma.systemSetting.findUnique({ where: { key } });
  if (row?.value) return row.value;
  if (key in DEFAULTS) return DEFAULTS[key];
  return null;
}

export async function getSettings(): Promise<Record<string, string>> {
  const rows = await prisma.systemSetting.findMany();
  const map: Record<string, string> = { ...DEFAULTS };
  for (const r of rows) map[r.key] = r.value;
  return map;
}

export async function setSetting(key: string, value: string) {
  await prisma.systemSetting.upsert({
    where: { key },
    update: { value },
    create: { key, value },
  });
}

export async function getAnthropicKey(): Promise<string | null> {
  const fromDb = await getSetting(SETTING_KEYS.anthropicApiKey);
  return fromDb || process.env.ANTHROPIC_API_KEY || null;
}
