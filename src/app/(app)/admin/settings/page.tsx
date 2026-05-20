import { requirePermission } from "@/lib/session";
import { getSettings, SETTING_KEYS } from "@/lib/settings";
import { buildConsentUrl } from "@/lib/docusign";
import {
  PageHeader,
  Card,
  Input,
  Select,
  Field,
  Badge,
} from "@/components/ui";
import { saveSettings } from "./actions";
import { SubmitButton } from "@/components/submit-button";

export default async function SettingsPage() {
  await requirePermission("admin.system");
  const s = await getSettings();
  const hasKey = Boolean(s[SETTING_KEYS.anthropicApiKey]);
  const hasTwilio = Boolean(s[SETTING_KEYS.twilioToken]);
  const hasWati = Boolean(s[SETTING_KEYS.watiToken]);
  const provider = s[SETTING_KEYS.whatsappProvider] ?? "none";
  const hasDocusign =
    Boolean(s[SETTING_KEYS.docusignIntegrationKey]) &&
    Boolean(s[SETTING_KEYS.docusignUserId]) &&
    Boolean(s[SETTING_KEYS.docusignAccountId]) &&
    Boolean(s[SETTING_KEYS.docusignBaseUri]) &&
    Boolean(s[SETTING_KEYS.docusignPrivateKey]);

  // Pre-compute the consent URL + the exact redirect_uri the curator must
  // register in DocuSign Apps and Keys. Both shown in the UI.
  const publicUrl = (
    s[SETTING_KEYS.publicUrl] ||
    "https://wayfind-os.vercel.app"
  ).replace(/\/+$/, "");
  const docusignRedirectUri = `${publicUrl}/api/portal/docusign/consent-return`;
  const docusignConsentUrl = hasDocusign
    ? await buildConsentUrl({
        integrationKey: s[SETTING_KEYS.docusignIntegrationKey],
        oauthHost: s[SETTING_KEYS.docusignOauthHost] || "account-d.docusign.com",
        publicUrl,
      })
    : null;

  return (
    <div className="max-w-3xl">
      <PageHeader
        title="System Settings"
        subtitle="AI engine, invoicing, client sharing, and WhatsApp delivery"
      />
      <Card>
        <form action={saveSettings} className="space-y-6">
          {/* AI ENGINE */}
          <Section title="Anthropic AI Engine" badge={hasKey ? "configured" : "no key"} tone={hasKey ? "green" : "red"}>
            <Field label="Anthropic API Key">
              <Input
                name="anthropic_api_key"
                type="password"
                autoComplete="off"
                placeholder={
                  hasKey
                    ? "•••••••••••••• (leave blank to keep current)"
                    : "sk-ant-..."
                }
              />
            </Field>
            <Field label="Model">
              <Select
                name="anthropic_model"
                defaultValue={s[SETTING_KEYS.anthropicModel]}
              >
                <option value="claude-opus-4-6">claude-opus-4-6</option>
                <option value="claude-sonnet-4-6">claude-sonnet-4-6</option>
                <option value="claude-haiku-4-5-20251001">
                  claude-haiku-4-5
                </option>
              </Select>
            </Field>
          </Section>

          {/* PUBLIC URL */}
          <Section
            title="Client Sharing"
            badge={
              s[SETTING_KEYS.publicUrl] || process.env.PUBLIC_URL
                ? "public URL set"
                : "using localhost"
            }
            tone={s[SETTING_KEYS.publicUrl] || process.env.PUBLIC_URL ? "green" : "amber"}
          >
            <Field label="Public URL (used in portal links)">
              <Input
                name="public_url"
                defaultValue={s[SETTING_KEYS.publicUrl] ?? ""}
                placeholder={process.env.PUBLIC_URL ?? "https://operations.redletterholidays.com"}
              />
            </Field>
            <p className="text-xs text-muted">
              Sets the prefix on shared invite links and QR codes. Falls back
              to the <code>PUBLIC_URL</code> environment variable, then
              localhost.
            </p>
          </Section>

          {/* WHATSAPP */}
          <Section
            title="WhatsApp Delivery"
            badge={
              provider === "none"
                ? "manual"
                : provider === "twilio"
                  ? hasTwilio
                    ? "Twilio configured"
                    : "Twilio incomplete"
                  : hasWati
                    ? "WATI configured"
                    : "WATI incomplete"
            }
            tone={
              provider === "none"
                ? "amber"
                : (provider === "twilio" && hasTwilio) ||
                    (provider === "wati" && hasWati)
                  ? "green"
                  : "red"
            }
          >
            <Field label="Provider">
              <Select name="whatsapp_provider" defaultValue={provider}>
                <option value="none">None (manual share only)</option>
                <option value="twilio">Twilio</option>
                <option value="wati">WATI</option>
              </Select>
            </Field>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Twilio Account SID">
                <Input
                  name="twilio_sid"
                  defaultValue={s[SETTING_KEYS.twilioSid] ?? ""}
                  placeholder="ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
                />
              </Field>
              <Field label="Twilio Auth Token">
                <Input
                  name="twilio_token"
                  type="password"
                  autoComplete="off"
                  placeholder={
                    hasTwilio
                      ? "•••••••••••••• (leave blank to keep)"
                      : "Twilio auth token"
                  }
                />
              </Field>
              <Field label="Twilio From (WhatsApp number)">
                <Input
                  name="twilio_from"
                  defaultValue={s[SETTING_KEYS.twilioFrom] ?? ""}
                  placeholder="whatsapp:+14155238886"
                />
              </Field>
              <div />
              <Field label="WATI Base URL">
                <Input
                  name="wati_base_url"
                  defaultValue={s[SETTING_KEYS.watiBaseUrl] ?? ""}
                  placeholder="https://live-server-12345.wati.io"
                />
              </Field>
              <Field label="WATI Access Token">
                <Input
                  name="wati_token"
                  type="password"
                  autoComplete="off"
                  placeholder={
                    hasWati
                      ? "•••••••••••••• (leave blank to keep)"
                      : "Bearer eyJhbGciOi..."
                  }
                />
              </Field>
            </div>
            <p className="text-xs text-muted">
              When configured, portal invites attempt a real WhatsApp send to
              the lead&apos;s phone in addition to surfacing the manual share
              link.
            </p>
          </Section>

          {/* INVOICING */}
          <Section title="Invoicing">
            <div className="grid grid-cols-2 gap-4">
              <Field label="Company GSTIN">
                <Input
                  name="company_gstin"
                  defaultValue={s[SETTING_KEYS.companyGstin] ?? ""}
                  placeholder="06AABCR1234A1Z5"
                />
              </Field>
              <Field label="Invoice Number Prefix">
                <Input
                  name="invoice_prefix"
                  defaultValue={s[SETTING_KEYS.invoicePrefix]}
                />
              </Field>
            </div>
          </Section>

          {/* DOCUSIGN — e-signature via the JWT grant flow */}
          <Section
            title="DocuSign · Authorise & Sign"
            badge={hasDocusign ? "configured" : "not configured"}
            tone={hasDocusign ? "green" : "red"}
          >
            <div className="grid grid-cols-2 gap-4">
              <Field label="Integration Key (Client ID)">
                <Input
                  name={SETTING_KEYS.docusignIntegrationKey}
                  defaultValue={s[SETTING_KEYS.docusignIntegrationKey] ?? ""}
                  placeholder="8ab271d8-…"
                />
              </Field>
              <Field label="Impersonation User ID">
                <Input
                  name={SETTING_KEYS.docusignUserId}
                  defaultValue={s[SETTING_KEYS.docusignUserId] ?? ""}
                  placeholder="668bcdd0-…"
                />
              </Field>
              <Field label="API Account ID">
                <Input
                  name={SETTING_KEYS.docusignAccountId}
                  defaultValue={s[SETTING_KEYS.docusignAccountId] ?? ""}
                  placeholder="d948989b-…"
                />
              </Field>
              <Field label="Account Base URI">
                <Input
                  name={SETTING_KEYS.docusignBaseUri}
                  defaultValue={s[SETTING_KEYS.docusignBaseUri] ?? ""}
                  placeholder="https://demo.docusign.net"
                />
              </Field>
              <Field label="OAuth Host">
                <Select
                  name={SETTING_KEYS.docusignOauthHost}
                  defaultValue={
                    s[SETTING_KEYS.docusignOauthHost] ?? "account-d.docusign.com"
                  }
                >
                  <option value="account-d.docusign.com">
                    account-d.docusign.com (Demo)
                  </option>
                  <option value="account.docusign.com">
                    account.docusign.com (Production)
                  </option>
                </Select>
              </Field>
              <Field label="Return URL (optional)">
                <Input
                  name={SETTING_KEYS.docusignReturnUrl}
                  defaultValue={s[SETTING_KEYS.docusignReturnUrl] ?? ""}
                  placeholder="(defaults to Public URL)"
                />
              </Field>
            </div>
            <Field label="RSA Private Key (PEM)">
              <textarea
                name={SETTING_KEYS.docusignPrivateKey}
                rows={6}
                defaultValue={
                  s[SETTING_KEYS.docusignPrivateKey]
                    ? "•••••••••••••• PEM stored, paste new to replace"
                    : ""
                }
                placeholder="-----BEGIN RSA PRIVATE KEY-----…"
                className="w-full rounded-md border border-line bg-background/40 px-3 py-2 font-mono text-xs"
              />
            </Field>
            <div className="space-y-3 rounded-lg border border-amber-200 bg-amber-50/60 p-4 text-xs">
              <div className="font-medium text-amber-900">
                One-time setup: grant consent in DocuSign
              </div>
              <div className="text-amber-800">
                Before <strong>Authorise &amp; Sign</strong> works, the
                impersonation user must grant our app permission to act on
                their behalf — that&rsquo;s the JWT grant flow.
              </div>
              <ol className="ml-4 list-decimal space-y-1.5 text-amber-800">
                <li>
                  In DocuSign Admin → <em>Apps and Keys</em> → your app →{" "}
                  <em>Additional settings</em> → <strong>Redirect URIs</strong>,
                  add this <strong>exact</strong> URL (case-sensitive, trailing
                  slash matters):
                  <div className="mt-1 rounded bg-white px-2.5 py-1.5 font-mono text-[11px] text-amber-900 ring-1 ring-amber-200">
                    {docusignRedirectUri}
                  </div>
                </li>
                <li>
                  Open the consent URL below (in the same browser session as
                  the DocuSign impersonation user) and click{" "}
                  <strong>Allow</strong>:
                </li>
              </ol>
              {docusignConsentUrl ? (
                <a
                  href={docusignConsentUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-md bg-amber-900 px-3 py-1.5 text-xs font-medium text-amber-50 hover:bg-amber-950"
                >
                  Open DocuSign consent page →
                </a>
              ) : (
                <span className="italic text-amber-800">
                  Save the DocuSign credentials above first — then this becomes
                  a clickable link.
                </span>
              )}
            </div>
          </Section>

          <SubmitButton pendingText="Saving…">Save Settings</SubmitButton>
        </form>
      </Card>
    </div>
  );
}

function Section({
  title,
  badge,
  tone,
  children,
}: {
  title: string;
  badge?: string;
  tone?: "green" | "red" | "amber";
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-3 border-t border-line pt-5 first:border-t-0 first:pt-0">
      <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
        {title}
        {badge && (
          <Badge color={tone ?? "gray"}>{badge}</Badge>
        )}
      </div>
      {children}
    </div>
  );
}
