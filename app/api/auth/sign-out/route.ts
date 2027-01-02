import { NextResponse } from "next/server";
import { clearSession } from "@/modules/auth/server/server";

export async function POST() {
  await clearSession();
  return NextResponse.json({ data: { success: true } });
}
