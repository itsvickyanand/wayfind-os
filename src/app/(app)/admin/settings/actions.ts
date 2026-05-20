"use server";

import { revalidatePath } from "next/cache";
import { requirePermission } from "@/lib/session";
import { setSetting, SETTING_KEYS } from "@/lib/settings";
import { audit } from "@/lib/audit";
import { setToast } from "@/lib/toast";

export async function saveSettings(formData: FormData) {
  const user = await requirePermission("admin.system");

  const apiKey = String(formData.get("anthropic_api_key") || "").trim();
  // Empty submission keeps the existing key (the field shows a masked placeholder).
  if (apiKey && !apiKey.includes("•")) {
    await setSetting(SETTING_KEYS.anthropicApiKey, apiKey);
  }

  await setSetting(
    SETTING_KEYS.anthropicModel,
    String(formData.get("anthropic_model") || "claude-opus-4-6"),
  );
  await setSetting(
    SETTING_KEYS.companyGstin,
    String(formData.get("company_gstin") || ""),
  );
  await setSetting(
    SETTING_KEYS.invoicePrefix,
    String(formData.get("invoice_prefix") || "WFT/2026-27"),
  );
  await setSetting(
    SETTING_KEYS.publicUrl,
    String(formData.get("public_url") || "").trim(),
  );
  await setSetting(
    SETTING_KEYS.whatsappProvider,
    String(formData.get("whatsapp_provider") || "none"),
  );

  // Twilio + WATI creds — accept new values; leave existing ones if blank or
  // if the user submitted the masked placeholder.
  const twilioToken = String(formData.get("twilio_token") || "").trim();
  if (twilioToken && !twilioToken.includes("•")) {
    await setSetting(SETTING_KEYS.twilioToken, twilioToken);
  }
  await setSetting(
    SETTING_KEYS.twilioSid,
    String(formData.get("twilio_sid") || "").trim(),
  );
  await setSetting(
    SETTING_KEYS.twilioFrom,
    String(formData.get("twilio_from") || "").trim(),
  );

  const watiToken = String(formData.get("wati_token") || "").trim();
  if (watiToken && !watiToken.includes("•")) {
    await setSetting(SETTING_KEYS.watiToken, watiToken);
  }
  await setSetting(
    SETTING_KEYS.watiBaseUrl,
    String(formData.get("wati_base_url") || "").trim(),
  );

  // DocuSign — accept new values, keep existing on blank/masked submission.
  for (const key of [
    SETTING_KEYS.docusignIntegrationKey,
    SETTING_KEYS.docusignUserId,
    SETTING_KEYS.docusignAccountId,
    SETTING_KEYS.docusignBaseUri,
    SETTING_KEYS.docusignOauthHost,
    SETTING_KEYS.docusignReturnUrl,
  ] as const) {
    const v = String(formData.get(key) || "").trim();
    if (v) await setSetting(key, v);
  }
  const dsKey = String(formData.get(SETTING_KEYS.docusignPrivateKey) || "");
  if (dsKey && !dsKey.includes("•") && dsKey.includes("BEGIN")) {
    await setSetting(SETTING_KEYS.docusignPrivateKey, dsKey);
  }

  await audit(user.id, "settings.update", "SystemSetting");
  await setToast("Settings saved");
  revalidatePath("/admin/settings");
}
