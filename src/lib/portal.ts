import { randomBytes, randomInt } from "crypto";
import { cookies, headers } from "next/headers";
import { prisma } from "@/lib/prisma";

const COOKIE = "rl_portal";

export async function createPortalInvite(leadId: string) {
  const token = randomBytes(24).toString("hex");
  const otp = String(randomInt(100000, 999999));
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  await prisma.portalSession.create({
    data: { token, otp, leadId, expiresAt },
  });
  return { token, otp };
}

export async function verifyOtp(token: string, otp: string) {
  const session = await prisma.portalSession.findUnique({ where: { token } });
  if (!session || session.expiresAt < new Date()) return false;
  if (session.otp !== otp.trim()) return false;

  const hdrs = await headers();
  const ip =
    hdrs.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    hdrs.get("x-real-ip") ??
    null;

  await prisma.portalSession.update({
    where: { token },
    data: { verified: true, lastIp: ip },
  });
  const jar = await cookies();
  jar.set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 7 * 24 * 60 * 60,
  });
  return true;
}

// Returns the verified portal session's lead id, or null.
export async function getPortalLeadId(): Promise<string | null> {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (!token) return null;
  const session = await prisma.portalSession.findUnique({ where: { token } });
  if (!session || !session.verified || session.expiresAt < new Date())
    return null;
  return session.leadId;
}

export async function tokenLeadId(token: string): Promise<string | null> {
  const session = await prisma.portalSession.findUnique({ where: { token } });
  if (!session || session.expiresAt < new Date()) return null;
  return session.leadId;
}

export async function clearPortalCookie() {
  const jar = await cookies();
  jar.delete(COOKIE);
}
