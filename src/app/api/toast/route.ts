import { NextResponse } from "next/server";
import { popToast } from "@/lib/toast";

export async function GET() {
  const t = await popToast();
  return NextResponse.json(t ?? null);
}
