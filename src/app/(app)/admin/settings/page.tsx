import { requirePermission } from "@/lib/session";
import { getSettings, SETTING_KEYS } from "@/lib/settings";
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
