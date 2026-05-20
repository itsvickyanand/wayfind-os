import { NextRequest, NextResponse } from "next/server";
import { verifyOtp } from "@/lib/portal";

// One-click magic-link entry point. The invite URL we share with clients is
//   <PUBLIC_URL>/p/<token>?k=<otp>
// This handler verifies and redirects into the portal proper, so the client
// gets to the journey in one tap. Falls back to the OTP gate if either is
// missing or invalid.
export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get("token");
  const k = req.nextUrl.searchParams.get("k");
  if (!token) return NextResponse.redirect(new URL("/login", req.url));

  if (k) {
    const ok = await verifyOtp(token, k);
    if (ok) {
      return NextResponse.redirect(new URL(`/portal/${token}`, req.url));
    }
  }
  // Either no OTP or wrong OTP — drop them on the gate where they can type it.
  return NextResponse.redirect(new URL(`/portal/${token}`, req.url));
}
