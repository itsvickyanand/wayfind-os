// Cookie-based toast shelf. Server actions call `setToast()`; the client
// `<Toaster />` polls `/api/toast` which returns the pending toast and clears
// the cookie atomically.

import { cookies } from "next/headers";

export type ToastTone = "success" | "info" | "error" | "warning";

const COOKIE = "rl_toast";

export async function setToast(
  message: string,
  tone: ToastTone = "success",
): Promise<void> {
  const jar = await cookies();
  jar.set(COOKIE, JSON.stringify({ message, tone }), {
    httpOnly: false, // readable by the client toaster
    sameSite: "lax",
    path: "/",
    maxAge: 30,
  });
}

export async function popToast(): Promise<{
  message: string;
  tone: ToastTone;
} | null> {
  const jar = await cookies();
  const raw = jar.get(COOKIE)?.value;
  if (!raw) return null;
  jar.delete(COOKIE);
  try {
    const parsed = JSON.parse(raw);
    if (typeof parsed?.message === "string") {
      return {
        message: parsed.message,
        tone: parsed.tone ?? "success",
      };
    }
  } catch {}
  return null;
}
