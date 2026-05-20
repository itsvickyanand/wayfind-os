/**
 * Lightweight DocuSign client.
 *
 * Uses the JWT Grant OAuth flow — we sign a JWT with our RSA private key,
 * exchange it for an access token, then call the eSignature REST API. No
 * SDK dependency: just `node:crypto` + `fetch`.
 *
 * Credentials are read from SystemSetting (see SETTING_KEYS.docusign*).
 * Configure via /admin/docusign or by seeding the keys.
 *
 * Flow used by the portal "Authorize & Sign" button:
 *  1. createEnvelopeForItinerary() — uploads the rendered itinerary PDF as
 *     an envelope with one signer (the lead), embedded signing mode.
 *  2. recipientView()              — returns a short-lived signing URL the
 *     portal renders in an iframe.
 *  3. The portal redirects to /api/portal/docusign/return when signing is
 *     done (success/decline/expired), and we refresh envelope status.
 */
import { createSign } from "node:crypto";
import { getSetting, SETTING_KEYS } from "@/lib/settings";

// Build the consent URL DocuSign needs the impersonation user to click once.
// CRITICAL: the redirect_uri MUST exactly match a Redirect URI registered on
// the DocuSign app in Admin → Apps and Keys (trailing slashes are significant).
// We default to PUBLIC_URL + "/api/portal/docusign/consent-return" — make sure
// that exact string is in the DocuSign Redirect URIs list.
export async function buildConsentUrl(opts: {
  integrationKey: string;
  oauthHost: string;
  publicUrl?: string | null;
}): Promise<string> {
  const publicUrl = (
    opts.publicUrl ||
    (await getSetting(SETTING_KEYS.publicUrl)) ||
    process.env.PUBLIC_URL ||
    "https://wayfind-os.vercel.app"
  ).replace(/\/+$/, "");
  const redirectUri = `${publicUrl}/api/portal/docusign/consent-return`;
  // prompt=login forces DocuSign to show the login screen even if there's
  // an active session — guards against the "auto-redirected without Allow
  // screen" trap where consent ends up bound to the wrong account.
  return (
    `https://${opts.oauthHost}/oauth/auth?response_type=code` +
    `&scope=signature%20impersonation` +
    `&client_id=${opts.integrationKey}` +
    `&redirect_uri=${encodeURIComponent(redirectUri)}` +
    `&prompt=login`
  );
}

export class DocuSignNotConfiguredError extends Error {
  constructor() {
    super(
      "DocuSign is not configured. Set integration key, user id, account id, base URI and private key under Settings.",
    );
    this.name = "DocuSignNotConfiguredError";
  }
}

export class DocuSignConsentRequiredError extends Error {
  consentUrl: string;
  constructor(consentUrl: string) {
    super(
      "DocuSign user has not granted consent. Open consentUrl once to grant impersonation, then retry.",
    );
    this.name = "DocuSignConsentRequiredError";
    this.consentUrl = consentUrl;
  }
}

type DocuSignConfig = {
  integrationKey: string;
  userId: string;
  accountId: string;
  baseUri: string;       // e.g. https://demo.docusign.net (no /restapi/...)
  oauthHost: string;     // account-d.docusign.com (demo) / account.docusign.com (prod)
  privateKey: string;    // PEM
};

async function loadConfig(): Promise<DocuSignConfig> {
  const [integrationKey, userId, accountId, baseUri, oauthHost, privateKey] =
    await Promise.all([
      getSetting(SETTING_KEYS.docusignIntegrationKey),
      getSetting(SETTING_KEYS.docusignUserId),
      getSetting(SETTING_KEYS.docusignAccountId),
      getSetting(SETTING_KEYS.docusignBaseUri),
      getSetting(SETTING_KEYS.docusignOauthHost),
      getSetting(SETTING_KEYS.docusignPrivateKey),
    ]);
  if (!integrationKey || !userId || !accountId || !baseUri || !privateKey) {
    throw new DocuSignNotConfiguredError();
  }
  return {
    integrationKey,
    userId,
    accountId,
    baseUri: baseUri.replace(/\/+$/, ""),
    oauthHost: oauthHost || "account-d.docusign.com",
    privateKey,
  };
}

function base64url(input: Buffer | string) {
  const b = (Buffer.isBuffer(input) ? input : Buffer.from(input)).toString(
    "base64",
  );
  return b.replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");
}

// Build + sign a JWT for the `signature impersonation` scope and exchange it
// for an access token. The result is short-lived (~1h); we re-mint per call.
async function getAccessToken(cfg: DocuSignConfig): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const header = base64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claims = base64url(
    JSON.stringify({
      iss: cfg.integrationKey,
      sub: cfg.userId,
      aud: cfg.oauthHost,
      iat: now,
      exp: now + 3600,
      scope: "signature impersonation",
    }),
  );
  const signer = createSign("RSA-SHA256");
  signer.update(`${header}.${claims}`);
  signer.end();
  const signature = base64url(signer.sign(cfg.privateKey));
  const jwt = `${header}.${claims}.${signature}`;

  const body = new URLSearchParams({
    grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
    assertion: jwt,
  });
  const tokenUrl = `https://${cfg.oauthHost}/oauth/token`;
  let res: Response;
  try {
    res = await fetch(tokenUrl, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
    });
  } catch (e) {
    // Node's fetch throws TypeError "fetch failed" with the real reason on
    // `cause`. Surface that so the curator doesn't see a useless message.
    const causeMsg =
      (e as { cause?: { message?: string } })?.cause?.message ??
      (e instanceof Error ? e.message : "unknown");
    throw new Error(
      `Could not reach DocuSign OAuth (${tokenUrl}): ${causeMsg}`,
    );
  }
  if (!res.ok) {
    const txt = await res.text();
    // Surface the well-known consent_required case so the curator can grant it.
    if (txt.includes("consent_required")) {
      const consentUrl = await buildConsentUrl({
        integrationKey: cfg.integrationKey,
        oauthHost: cfg.oauthHost,
      });
      throw new DocuSignConsentRequiredError(consentUrl);
    }
    throw new Error(
      `DocuSign auth failed: ${res.status} ${res.statusText} — ${txt.slice(0, 240)}`,
    );
  }
  const json = (await res.json()) as { access_token?: string };
  if (!json.access_token) {
    throw new Error("DocuSign auth: no access_token in response");
  }
  return json.access_token;
}

// Generic authenticated fetch against the eSign REST API for our account.
async function dsFetch(
  cfg: DocuSignConfig,
  token: string,
  path: string,
  init?: RequestInit,
): Promise<Response> {
  const url = `${cfg.baseUri}/restapi/v2.1/accounts/${cfg.accountId}${path}`;
  try {
    return await fetch(url, {
      ...init,
      headers: {
        ...(init?.headers ?? {}),
        Authorization: `Bearer ${token}`,
      },
    });
  } catch (e) {
    const causeMsg =
      (e as { cause?: { message?: string } })?.cause?.message ??
      (e instanceof Error ? e.message : "unknown");
    throw new Error(`Could not reach DocuSign (${url}): ${causeMsg}`);
  }
}

export type CreateEnvelopeInput = {
  pdf: Buffer;
  pdfFileName: string;       // e.g. "itinerary-WFT-3705416.pdf"
  emailSubject: string;
  emailBody?: string;
  signer: { email: string; name: string; clientUserId?: string };
  // The portal page will iframe the recipientView. clientUserId enables
  // embedded signing — set it to the lead id so DocuSign treats this as
  // an authenticated session-bound signer.
};

export type CreateEnvelopeResult = {
  envelopeId: string;
  status: string;
};

export async function createEnvelopeForItinerary(
  input: CreateEnvelopeInput,
): Promise<CreateEnvelopeResult> {
  const cfg = await loadConfig();
  const token = await getAccessToken(cfg);

  const documentBase64 = input.pdf.toString("base64");
  const tabAnchor = "Authorise & Sign"; // matches the marker we'll stamp in the PDF
  const envelope = {
    emailSubject: input.emailSubject,
    emailBlurb: input.emailBody ?? "",
    status: "sent",
    documents: [
      {
        documentBase64,
        name: input.pdfFileName,
        fileExtension: "pdf",
        documentId: "1",
      },
    ],
    recipients: {
      signers: [
        {
          email: input.signer.email,
          name: input.signer.name,
          recipientId: "1",
          routingOrder: "1",
          ...(input.signer.clientUserId
            ? { clientUserId: input.signer.clientUserId }
            : {}),
          tabs: {
            signHereTabs: [
              {
                anchorString: tabAnchor,
                anchorUnits: "pixels",
                anchorYOffset: "-6",
                anchorXOffset: "0",
                anchorIgnoreIfNotPresent: "true",
              },
              // Fallback absolute placement on page 1 if the anchor isn't found
              {
                documentId: "1",
                pageNumber: "1",
                xPosition: "100",
                yPosition: "650",
              },
            ],
            dateSignedTabs: [
              {
                anchorString: tabAnchor,
                anchorUnits: "pixels",
                anchorYOffset: "14",
                anchorXOffset: "220",
                anchorIgnoreIfNotPresent: "true",
              },
            ],
          },
        },
      ],
    },
  };

  const res = await dsFetch(cfg, token, "/envelopes", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(envelope),
  });
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(
      `DocuSign envelope create failed: ${res.status} — ${txt.slice(0, 400)}`,
    );
  }
  const json = (await res.json()) as { envelopeId?: string; status?: string };
  if (!json.envelopeId) {
    throw new Error("DocuSign envelope create: no envelopeId in response");
  }
  return { envelopeId: json.envelopeId, status: json.status ?? "sent" };
}

export type RecipientViewInput = {
  envelopeId: string;
  signer: { email: string; name: string; clientUserId: string };
  returnUrl: string;
};

export async function recipientView(
  input: RecipientViewInput,
): Promise<{ url: string }> {
  const cfg = await loadConfig();
  const token = await getAccessToken(cfg);
  const res = await dsFetch(
    cfg,
    token,
    `/envelopes/${encodeURIComponent(input.envelopeId)}/views/recipient`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        returnUrl: input.returnUrl,
        authenticationMethod: "none",
        email: input.signer.email,
        userName: input.signer.name,
        clientUserId: input.signer.clientUserId,
      }),
    },
  );
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(
      `DocuSign recipientView failed: ${res.status} — ${txt.slice(0, 400)}`,
    );
  }
  const json = (await res.json()) as { url?: string };
  if (!json.url) throw new Error("DocuSign recipientView: no url");
  return { url: json.url };
}

export async function getEnvelopeStatus(envelopeId: string): Promise<{
  status: string;
  statusChangedDateTime?: string;
}> {
  const cfg = await loadConfig();
  const token = await getAccessToken(cfg);
  const res = await dsFetch(
    cfg,
    token,
    `/envelopes/${encodeURIComponent(envelopeId)}`,
  );
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(
      `DocuSign envelope status failed: ${res.status} — ${txt.slice(0, 240)}`,
    );
  }
  return (await res.json()) as {
    status: string;
    statusChangedDateTime?: string;
  };
}

// Download the combined signed PDF (DocuSign returns one merged PDF by default).
export async function downloadSignedPdf(envelopeId: string): Promise<Buffer> {
  const cfg = await loadConfig();
  const token = await getAccessToken(cfg);
  const res = await dsFetch(
    cfg,
    token,
    `/envelopes/${encodeURIComponent(envelopeId)}/documents/combined`,
    { headers: { Accept: "application/pdf" } },
  );
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(
      `DocuSign download failed: ${res.status} — ${txt.slice(0, 240)}`,
    );
  }
  const ab = await res.arrayBuffer();
  return Buffer.from(ab);
}
