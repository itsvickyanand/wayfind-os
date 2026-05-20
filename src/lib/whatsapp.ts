// Pluggable WhatsApp sender. Reads provider + credentials from SystemSetting so
// the user can swap providers at runtime through the Settings UI.
//
// Currently supports:
//   - twilio: WhatsApp via Twilio sandbox or business numbers
//   - wati:   Indian provider with a simple REST API
//
// If no provider is configured (or required fields are missing) `sendWhatsApp`
// returns `{ ok: false, reason: 'not_configured' }` and callers fall back to
// the manual share-link flow (wa.me) on the invite card.

import { getSettings, SETTING_KEYS } from "@/lib/settings";

export type WhatsAppResult =
  | { ok: true; provider: "twilio" | "wati"; messageId: string }
  | { ok: false; reason: "not_configured" | "missing_phone" | string };

function digitsOnly(phone: string): string {
  return phone.replace(/[^\d+]/g, "");
}

export async function sendWhatsApp(
  to: string | null | undefined,
  body: string,
): Promise<WhatsAppResult> {
  if (!to) return { ok: false, reason: "missing_phone" };
  const cfg = await getSettings();
  const provider = cfg[SETTING_KEYS.whatsappProvider] ?? "none";

  if (provider === "twilio") {
    const sid = cfg[SETTING_KEYS.twilioSid];
    const token = cfg[SETTING_KEYS.twilioToken];
    const from = cfg[SETTING_KEYS.twilioFrom];
    if (!sid || !token || !from) return { ok: false, reason: "not_configured" };

    const auth = Buffer.from(`${sid}:${token}`).toString("base64");
    const toAddr = `whatsapp:${digitsOnly(to)}`;
    const fromAddr = from.startsWith("whatsapp:") ? from : `whatsapp:${from}`;
    const params = new URLSearchParams({
      To: toAddr,
      From: fromAddr,
      Body: body,
    });

    try {
      const res = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`,
        {
          method: "POST",
          headers: {
            Authorization: `Basic ${auth}`,
            "Content-Type": "application/x-www-form-urlencoded",
          },
          body: params,
        },
      );
      if (!res.ok) {
        const t = await res.text();
        return { ok: false, reason: `twilio:${res.status}:${t.slice(0, 120)}` };
      }
      const json = (await res.json()) as { sid?: string };
      return { ok: true, provider: "twilio", messageId: json.sid ?? "" };
    } catch (e) {
      return {
        ok: false,
        reason: `twilio:exception:${(e as Error).message}`,
      };
    }
  }

  if (provider === "wati") {
    const base = cfg[SETTING_KEYS.watiBaseUrl];
    const token = cfg[SETTING_KEYS.watiToken];
    if (!base || !token) return { ok: false, reason: "not_configured" };
    const phone = digitsOnly(to).replace(/^\+/, "");
    try {
      const url = `${base.replace(/\/$/, "")}/api/v1/sendSessionMessage/${phone}?messageText=${encodeURIComponent(body)}`;
      const res = await fetch(url, {
        method: "POST",
        headers: {
          Authorization: token.startsWith("Bearer ") ? token : `Bearer ${token}`,
          Accept: "application/json",
        },
      });
      if (!res.ok) {
        const t = await res.text();
        return { ok: false, reason: `wati:${res.status}:${t.slice(0, 120)}` };
      }
      const json = (await res.json()) as { messageId?: string };
      return { ok: true, provider: "wati", messageId: json.messageId ?? "" };
    } catch (e) {
      return { ok: false, reason: `wati:exception:${(e as Error).message}` };
    }
  }

  return { ok: false, reason: "not_configured" };
}

export function buildInviteMessage(opts: {
  clientName: string;
  curatorName: string;
  link: string;
  otp: string;
}): string {
  const firstName = opts.clientName.split(/\s+/)[0] || "there";
  return [
    `Dear ${firstName},`,
    "",
    "Your private journey with Red Letter Holidays is ready for your review.",
    "",
    `Open your trip portal:`,
    opts.link,
    "",
    `One-time verification code: ${opts.otp}`,
    "(valid for 7 days)",
    "",
    `With warm regards,`,
    opts.curatorName,
    `Red Letter Holidays`,
  ].join("\n");
}
