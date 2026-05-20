"use client";

import { useActionState } from "react";
import { loginAction } from "./actions";
import { Button, Input, Field } from "@/components/ui";

export default function LoginPage() {
  const [error, formAction, pending] = useActionState(loginAction, undefined);

  return (
    <div className="flex min-h-screen">
      {/* Brand panel */}
      <div className="relative hidden w-1/2 flex-col justify-between overflow-hidden bg-sidebar p-12 text-white lg:flex">
        <div
          className="pointer-events-none absolute inset-0 opacity-40"
          style={{
            background:
              "radial-gradient(120% 90% at 100% 0%, rgba(200,16,46,0.55) 0%, transparent 55%), radial-gradient(90% 80% at 0% 100%, rgba(184,137,59,0.35) 0%, transparent 50%)",
          }}
        />
        <div className="relative flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand font-display text-xl font-bold">
            R
          </div>
          <span className="font-display text-xl font-semibold">
            RedLetter OS
          </span>
        </div>
        <div className="relative">
          <div className="mb-3 text-xs font-semibold uppercase tracking-[0.22em] text-white/50">
            Bespoke Journeys, Operated Flawlessly
          </div>
          <h1 className="font-display text-4xl font-semibold leading-tight">
            From inquiry to confirmed booking — one nerve centre.
          </h1>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-white/60">
            CRM, AI itineraries, quotations, a premium client portal, finance
            and operations — unified for Red Letter Holidays.
          </p>
        </div>
        <div className="relative text-xs text-white/40">
          © {new Date().getFullYear()} Red Letter Holidays Pvt. Ltd. ·
          Gurugram, India
        </div>
      </div>

      {/* Form */}
      <div className="flex w-full items-center justify-center bg-background p-6 lg:w-1/2">
        <div className="w-full max-w-sm">
          <div className="mb-8">
            <div className="text-xs font-semibold uppercase tracking-[0.18em] text-brand">
              Welcome back
            </div>
            <h2 className="mt-1 font-display text-3xl font-semibold text-foreground">
              Sign in
            </h2>
            <p className="mt-1.5 text-sm text-muted">
              Access the operations platform
            </p>
          </div>
          <form action={formAction} className="space-y-4">
            <Field label="Email">
              <Input
                name="email"
                type="email"
                required
                placeholder="you@redletter.test"
                defaultValue="admin@redletter.test"
              />
            </Field>
            <Field label="Password">
              <Input
                name="password"
                type="password"
                required
                placeholder="••••••••"
                defaultValue="password123"
              />
            </Field>
            {error && (
              <p className="rounded-lg bg-red-50 px-3 py-2.5 text-sm text-red-600 ring-1 ring-inset ring-red-200">
                {error}
              </p>
            )}
            <Button type="submit" disabled={pending} className="w-full">
              {pending ? "Signing in…" : "Sign in"}
            </Button>
          </form>
          <div className="mt-6 rounded-lg border border-line bg-surface px-4 py-3 text-xs text-muted">
            <span className="font-medium text-foreground">Demo accounts:</span>{" "}
            admin@ · sales@ · salesmgr@ · ops@ · finance@ redletter.test —
            password{" "}
            <span className="font-mono text-foreground">password123</span>
          </div>
        </div>
      </div>
    </div>
  );
}
