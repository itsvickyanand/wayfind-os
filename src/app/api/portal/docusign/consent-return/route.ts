/**
 * DocuSign consent-grant return URL.
 *
 * Lands here after the impersonation user clicks "Allow" on the DocuSign
 * consent screen. We don't need the auth code (we're using JWT grant, not
 * authorization-code grant) — we just confirm to the curator that consent
 * has been recorded server-side at DocuSign, then bounce back to settings.
 *
 * IMPORTANT: This exact URL must be added to the DocuSign app's Redirect
 * URIs (Admin → Apps and Keys → Additional settings → Redirect URIs).
 */
import { NextResponse, NextRequest } from "next/server";
import { setToast } from "@/lib/toast";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const error = url.searchParams.get("error");
  const code = url.searchParams.get("code");

  if (error) {
    await setToast(
      `DocuSign consent failed: ${error}. Double-check the Redirect URI exactly matches what's registered in Apps and Keys.`,
      "warning",
    );
    return NextResponse.redirect(new URL(`/admin/settings`, req.url));
  }

  if (code) {
    await setToast(
      "DocuSign consent granted. Retry Authorise & Sign on a client portal.",
      "success",
    );
    return NextResponse.redirect(new URL(`/admin/settings`, req.url));
  }

  // Unknown landing — just go back to settings.
  return NextResponse.redirect(new URL(`/admin/settings`, req.url));
}
