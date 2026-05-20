/**
 * DocuSign consent-grant return URL.
 *
 * Lands here after the impersonation user clicks "Allow" on the DocuSign
 * consent screen. To diagnose user-mapping issues, this route exchanges the
 * received ?code= for an access token and calls /oauth/userinfo to identify
 * WHICH DocuSign user just granted consent. Renders that on screen so the
 * curator can either reuse the existing impersonation user or update it to
 * the GUID that actually has consent.
 *
 * IMPORTANT: This exact URL must be added to the DocuSign app's Redirect
 * URIs (Admin → Apps and Keys → Additional settings → Redirect URIs).
 */
import { NextResponse, NextRequest } from "next/server";
import { getSetting, SETTING_KEYS } from "@/lib/settings";

export const runtime = "nodejs";

function html(title: string, body: string, tone: "ok" | "warn" | "err" = "ok") {
  const bg = tone === "err" ? "#fff5f5" : tone === "warn" ? "#fff9eb" : "#f4f7ff";
  const accent = tone === "err" ? "#c53030" : tone === "warn" ? "#9a6700" : "#0b4ca7";
  return new NextResponse(
    `<!doctype html>
<html><head><meta charset="utf-8"><title>${title}</title>
<style>
  body { font-family: -apple-system, ui-sans-serif, sans-serif; background:${bg}; color:#1a1a1a; padding: 48px; max-width: 760px; margin: 0 auto; line-height: 1.55; }
  h1 { font-size: 22px; margin: 0 0 8px 0; color: ${accent}; }
  pre { background: white; border: 1px solid #e3e3e3; border-radius: 8px; padding: 14px; overflow: auto; font-size: 12px; }
  code { background: white; padding: 1px 6px; border-radius: 4px; border: 1px solid #e3e3e3; font-size: 12.5px; }
  .row { background: white; border:1px solid #e3e3e3; border-radius:8px; padding: 14px 18px; margin: 10px 0; }
  .label { font-size: 11px; text-transform: uppercase; letter-spacing: 0.06em; color: #666; margin-bottom: 3px; }
  .val { font-family: ui-monospace, Menlo, monospace; font-size: 13.5px; word-break: break-all; }
  a { color: ${accent}; }
  .actions { margin-top: 18px; }
  .actions a { display: inline-block; margin-right: 10px; padding: 8px 14px; background: ${accent}; color: white; border-radius: 6px; text-decoration: none; font-size: 13px; }
</style></head><body>
<h1>${title}</h1>
${body}
<div class="actions">
  <a href="/admin/settings">← Back to Settings</a>
</div>
</body></html>`,
    { headers: { "Content-Type": "text/html; charset=utf-8" } },
  );
}

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const error = url.searchParams.get("error");
  const errorDesc = url.searchParams.get("error_description");
  const code = url.searchParams.get("code");

  if (error) {
    return html(
      "DocuSign consent error",
      `<div class="row"><div class="label">Error</div><div class="val">${error}</div></div>
       ${errorDesc ? `<div class="row"><div class="label">Description</div><div class="val">${errorDesc}</div></div>` : ""}
       <p>Most common cause: the Redirect URI registered in DocuSign doesn't exactly match the one we sent. Verify in DocuSign Admin → Apps and Keys → Additional settings.</p>`,
      "err",
    );
  }

  if (!code) {
    return html(
      "No code received",
      `<p>DocuSign redirected here but didn't include an authorisation code. This usually means the consent flow was cancelled or the URL was hit directly.</p>`,
      "warn",
    );
  }

  // Exchange code for an access token. Try without a client_secret first
  // (works for public/PKCE-style apps). If DocuSign rejects that, we fall
  // back to showing the raw code so the curator can try a different flow.
  const integrationKey = await getSetting(SETTING_KEYS.docusignIntegrationKey);
  const oauthHost = await getSetting(SETTING_KEYS.docusignOauthHost) || "account-d.docusign.com";
  const publicUrl = (
    (await getSetting(SETTING_KEYS.publicUrl)) ||
    process.env.PUBLIC_URL ||
    "https://wayfind-os.vercel.app"
  ).replace(/\/+$/, "");
  const redirectUri = `${publicUrl}/api/portal/docusign/consent-return`;

  // DocuSign for code-grant exchange requires Basic auth with integration_key:secret
  // OR with integration_key alone (for public clients). We don't store a secret —
  // try integration_key:<empty>. Most likely fails; we surface the result either way.
  const basic = Buffer.from(`${integrationKey}:`).toString("base64");
  let userinfo: Record<string, unknown> | null = null;
  let exchangeError: string | null = null;
  try {
    const tokRes = await fetch(`https://${oauthHost}/oauth/token`, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Authorization: `Basic ${basic}`,
      },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code,
        redirect_uri: redirectUri,
      }),
    });
    const tokTxt = await tokRes.text();
    if (!tokRes.ok) {
      exchangeError = `token exchange ${tokRes.status}: ${tokTxt.slice(0, 200)}`;
    } else {
      const tok = JSON.parse(tokTxt) as { access_token?: string };
      if (tok.access_token) {
        const uiRes = await fetch(`https://${oauthHost}/oauth/userinfo`, {
          headers: { Authorization: `Bearer ${tok.access_token}` },
        });
        if (uiRes.ok) {
          userinfo = await uiRes.json();
        } else {
          exchangeError = `userinfo ${uiRes.status}: ${(await uiRes.text()).slice(0, 200)}`;
        }
      } else {
        exchangeError = "token exchange ok but no access_token in response";
      }
    }
  } catch (e) {
    exchangeError = e instanceof Error ? e.message : "unknown exchange error";
  }

  const storedUserId = await getSetting(SETTING_KEYS.docusignUserId);

  if (userinfo) {
    const sub = String(userinfo.sub ?? "");
    const match = sub === storedUserId;
    return html(
      "DocuSign consent recorded ✓",
      `<p>Below is the DocuSign user whose consent was just granted. Compare with our impersonation user.</p>
       <div class="row"><div class="label">Signed-in user (sub)</div><div class="val">${sub}</div></div>
       <div class="row"><div class="label">Name</div><div class="val">${String(userinfo.name ?? "—")}</div></div>
       <div class="row"><div class="label">Email</div><div class="val">${String(userinfo.email ?? "—")}</div></div>
       <div class="row"><div class="label">Our docusign_user_id (the JWT impersonation target)</div><div class="val">${storedUserId ?? "(not set)"}</div></div>
       ${
         match
           ? `<div class="row" style="background:#e8f7ed; border-color:#86d39d"><strong>✓ Match.</strong> JWT auth should now work. Retry Authorise & Sign on the portal.</div>`
           : `<div class="row" style="background:#fff5f5; border-color:#f1b0b7">
                <strong>✗ Mismatch.</strong> The consent was granted to <code>${sub}</code>,
                but our impersonation target is <code>${storedUserId}</code>.
                <br/><br/>
                Two ways to resolve:
                <ol>
                  <li>Sign in to DocuSign as the user with sub <code>${storedUserId}</code> and click the consent link again. (You will need that user's email + password.)</li>
                  <li><strong>OR</strong> update our impersonation target to <code>${sub}</code> by running this SQL on Neon, or by editing the DB row directly.
                    <pre>update "SystemSetting" set value = '${sub}' where key = 'docusign_user_id';</pre>
                  </li>
                </ol>
              </div>`
       }
       <details><summary>Full userinfo payload</summary><pre>${JSON.stringify(userinfo, null, 2).replace(/</g, "&lt;")}</pre></details>`,
      userinfo.sub === storedUserId ? "ok" : "warn",
    );
  }

  // Code exchange didn't succeed — DocuSign probably wants a client_secret.
  // Surface the raw code so the curator can examine it.
  return html(
    "Consent code received — but couldn't identify the user",
    `<p>DocuSign returned a consent code but we couldn't exchange it for user info (likely because the integration key is configured as a confidential client requiring a secret we don't store).</p>
     <div class="row"><div class="label">Raw code (do not share publicly)</div><div class="val">${code}</div></div>
     ${exchangeError ? `<div class="row"><div class="label">Exchange error</div><div class="val">${exchangeError}</div></div>` : ""}
     <p>The fact that you reached this page <em>does</em> mean someone granted consent. To find out which user:</p>
     <ol>
       <li>Open <a href="https://admindemo.docusign.com/users" target="_blank">https://admindemo.docusign.com/users</a> (the Admin → Users page)</li>
       <li>You'll see a list of users in your account. Each row has an <strong>API Username</strong> (a GUID).</li>
       <li>Find the row matching <code>${storedUserId ?? "(no user_id set)"}</code> — that's the email that needs to be signed in when granting consent.</li>
       <li>Log out of DocuSign, log in as <em>that</em> email, retry the consent link.</li>
     </ol>`,
    "warn",
  );
}
