"use client";

import { useActionState } from "react";

export function OtpGate({
  token,
  action,
}: {
  token: string;
  action: (
    token: string,
    formData: FormData,
  ) => Promise<string | undefined>;
}) {
  const bound = action.bind(null, token);
  const [error, formAction, pending] = useActionState(
    async (_prev: string | undefined, fd: FormData) => bound(fd),
    undefined,
  );

  return (
    <div className="mx-auto max-w-sm rounded-xl border border-zinc-200 bg-white p-6">
      <h1 className="text-lg font-semibold text-zinc-800">Verify it&apos;s you</h1>
      <p className="mt-1 mb-4 text-sm text-zinc-500">
        Enter the 6-digit code shared by your travel consultant.
      </p>
      <form action={formAction} className="space-y-3">
        <input
          name="otp"
          inputMode="numeric"
          maxLength={6}
          required
          placeholder="••••••"
          className="w-full rounded-md border border-zinc-300 px-3 py-2 text-center text-lg tracking-[0.5em] outline-none focus:border-brand"
        />
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button
          type="submit"
          disabled={pending}
          className="w-full rounded-md bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-dark disabled:opacity-50"
        >
          {pending ? "Verifying…" : "Continue"}
        </button>
      </form>
    </div>
  );
}
