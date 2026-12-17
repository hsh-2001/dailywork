import { NextResponse } from "next/server";
import { getCurrentAuthUser } from "@/lib/auth/current-user";
import { setSession } from "@/lib/auth/server";

export async function GET() {
  const user = await getCurrentAuthUser();
  if (user) await setSession(user.id);
  return NextResponse.json({ data: user });
}
