// Resolves the public base URL used to build shareable links (portal invites,
// QR codes, share-to-WhatsApp). Precedence:
//   1. The `public_url` value saved in SystemSetting (admin-controlled at runtime).
//   2. The PUBLIC_URL environment variable.
//   3. NEXTAUTH_URL (commonly already set on deployments).
//   4. http://localhost:3000 as a safe fallback for local dev.

import { getSetting } from "@/lib/settings";

export async function publicBaseUrl(): Promise<string> {
  const fromDb = await getSetting("public_url");
  const raw =
    fromDb ||
    process.env.PUBLIC_URL ||
    process.env.NEXTAUTH_URL ||
    "http://localhost:3000";
  // Trim trailing slash for predictable concatenation.
  return raw.replace(/\/$/, "");
}

// "Magic" one-click portal link: clicking it auto-verifies the OTP and lands
// the client on the journey without any gate. Falls back to the manual OTP
// flow if the link is tampered with.
export async function portalLink(
  token: string,
  otp?: string | null,
): Promise<string> {
  const base = await publicBaseUrl();
  if (otp) {
    const u = new URL(`${base}/api/portal/open`);
    u.searchParams.set("token", token);
    u.searchParams.set("k", otp);
    return u.toString();
  }
  return `${base}/portal/${token}`;
}
