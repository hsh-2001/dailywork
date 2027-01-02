import {
  getCurrentAuthUser,
  getCurrentUserRecord,
} from "@/modules/auth/server/current-user";
import { hasPermission } from "@/modules/auth/server/permissions";
import { NextResponse } from "next/server";

export async function POST() {
  try {
    const user = await getCurrentAuthUser();
    if (!user) {
      return NextResponse.json({ message: "Authentication required" }, { status: 401 });
    }
    if (!hasPermission(user, "settings.view")) return NextResponse.json({ message: "Permission denied" }, { status: 403 });

    const savedUser = await getCurrentUserRecord(user.id);

    return NextResponse.json({ data: savedUser });
  } catch (cause) {
    console.error("Unable to load authenticated user", cause);
    return NextResponse.json({ message: "Unable to load user" }, { status: 500 });
  }
}
