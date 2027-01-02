import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { readJsonBody } from "@/lib/api/request";
import db from "@/db/db";
import { usersTable } from "@/modules/auth/db/tables/users";
import { getCurrentAuthUser } from "@/modules/auth/server/current-user";
import { hasPermission } from "@/modules/auth/server/permissions";
import { hashPassword, verifyPassword } from "@/modules/auth/server/password";

export async function PATCH(request: Request) {
  try {
    const currentUser = await getCurrentAuthUser();
    if (!currentUser) return NextResponse.json({ message: "Sign in to change your password." }, { status: 401 });
    if (!hasPermission(currentUser, "settings.update")) return NextResponse.json({ message: "Permission denied." }, { status: 403 });
    const parsedBody = await readJsonBody(request);
    if (!parsedBody.ok) return NextResponse.json({ message: "A valid JSON body is required." }, { status: 400 });
    const body = parsedBody.value as { currentPassword?: unknown; newPassword?: unknown };
    const currentPassword = typeof body.currentPassword === "string" ? body.currentPassword : "";
    const newPassword = typeof body.newPassword === "string" ? body.newPassword : "";
    if (newPassword.length < 6 || newPassword.length > 1024) {
      return NextResponse.json({ message: "Use a new password with at least 6 characters." }, { status: 400 });
    }
    const [user] = await db.select().from(usersTable).where(eq(usersTable.userId, currentUser.id)).limit(1);
    if (!user || (user.password && !await verifyPassword(currentPassword, user.password))) {
      return NextResponse.json({ message: "Current password is incorrect." }, { status: 403 });
    }
    await db.update(usersTable).set({ password: await hashPassword(newPassword), modifiedAt: new Date() }).where(eq(usersTable.id, user.id));
    return NextResponse.json({ message: "Password updated." });
  } catch (error) {
    console.error("Unable to update password", error);
    return NextResponse.json({ message: "Unable to update password." }, { status: 500 });
  }
}
