"use client";

import { useState } from "react";
import {
  Copy,
  Check,
  MessageCircle,
  Mail,
  QrCode,
  Send,
  ExternalLink,
} from "lucide-react";

export type InviteSession = {
  id: string;
  token: string;
  otp: string;
  verified: boolean;
  expiresAt: string;
  fullUrl: string;
  qrDataUrl: string;
  whatsappHref: string | null; // wa.me link with pre-filled message
  emailHref: string; // mailto link
  message: string; // pre-formatted body for "copy as message"
  realSendStatus?: string | null; // info text if real WhatsApp send was attempted
};

export function InviteShare({ session }: { session: InviteSession }) {
  const [copied, setCopied] = useState<string | null>(null);
  const [showQr, setShowQr] = useState(false);

  function copy(value: string, what: string) {
    navigator.clipboard?.writeText(value).then(() => {
      setCopied(what);
      setTimeout(() => setCopied(null), 1600);
    });
  }

  return (
    <div className="rounded-xl border border-line bg-background/40 p-3">
      <div className="mb-2 flex items-center justify-between">
        <span className="truncate font-mono text-[11px] text-muted">
          {session.fullUrl.replace(/^https?:\/\//, "")}
        </span>
        <a
          href={session.fullUrl}
          target="_blank"
          rel="noreferrer"
          title="Open in new tab"
          className="text-muted hover:text-brand"
        >
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>

      <div className="mb-2 flex items-center justify-between text-xs">
        <span className="text-muted">
          OTP{" "}
          <span className="font-mono text-sm font-semibold tracking-widest text-foreground">
            {session.otp}
          </span>
        </span>
        <span
          className={
            session.verified ? "text-green-600" : "text-muted"
          }
        >
          {session.verified ? "verified" : "pending"} · exp{" "}
          {new Date(session.expiresAt).toLocaleDateString("en-IN")}
        </span>
      </div>

      <div className="flex flex-wrap gap-1.5">
        <ShareBtn
          icon={
            copied === "link" ? (
              <Check className="h-3 w-3" />
            ) : (
              <Copy className="h-3 w-3" />
            )
          }
          label={copied === "link" ? "Copied" : "Copy link"}
          onClick={() => copy(session.fullUrl, "link")}
        />
        <ShareBtn
          icon={
            copied === "otp" ? (
              <Check className="h-3 w-3" />
            ) : (
              <Copy className="h-3 w-3" />
            )
          }
          label={copied === "otp" ? "Copied" : "Copy OTP"}
          onClick={() => copy(session.otp, "otp")}
        />
        <ShareBtn
          icon={
            copied === "msg" ? (
              <Check className="h-3 w-3" />
            ) : (
              <Send className="h-3 w-3" />
            )
          }
          label={copied === "msg" ? "Copied" : "Copy as message"}
          onClick={() => copy(session.message, "msg")}
        />
        {session.whatsappHref && (
          <a
            href={session.whatsappHref}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 rounded-full border border-line bg-surface px-2.5 py-1 text-[11px] text-foreground transition-colors hover:border-brand/40 hover:text-brand"
          >
            <MessageCircle className="h-3 w-3 text-green-600" />
            WhatsApp
          </a>
        )}
        <a
          href={session.emailHref}
          className="inline-flex items-center gap-1 rounded-full border border-line bg-surface px-2.5 py-1 text-[11px] text-foreground transition-colors hover:border-brand/40 hover:text-brand"
        >
          <Mail className="h-3 w-3" />
          Email
        </a>
        <button
          onClick={() => setShowQr((v) => !v)}
          className="inline-flex items-center gap-1 rounded-full border border-line bg-surface px-2.5 py-1 text-[11px] text-foreground transition-colors hover:border-brand/40 hover:text-brand"
        >
          <QrCode className="h-3 w-3" />
          {showQr ? "Hide QR" : "QR"}
        </button>
      </div>

      {showQr && (
        <div className="mt-3 flex flex-col items-center gap-2 rounded-lg border border-line bg-surface p-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={session.qrDataUrl}
            alt="Portal QR code"
            className="h-40 w-40 rounded-md"
          />
          <span className="text-[10px] uppercase tracking-wider text-muted">
            Scan to open portal
          </span>
        </div>
      )}

      {session.realSendStatus && (
        <div className="mt-2 text-[11px] text-muted">
          {session.realSendStatus}
        </div>
      )}
    </div>
  );
}

function ShareBtn({
  icon,
  label,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      type="button"
      className="inline-flex items-center gap-1 rounded-full border border-line bg-surface px-2.5 py-1 text-[11px] text-foreground transition-colors hover:border-brand/40 hover:text-brand"
    >
      {icon}
      {label}
    </button>
  );
}
