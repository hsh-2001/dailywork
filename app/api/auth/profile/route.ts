import { eq } from "drizzle-orm";
import { invalidateUserDataCache } from "@/lib/temp-cache";
import { NextResponse } from "next/server";
import { readJsonBody } from "@/lib/api/request";
import db from "@/db/db";
import { usersTable } from "@/modules/auth/db/tables/users";
import { getCurrentAuthUser } from "@/modules/auth/server/current-user";
import { hasPermission } from "@/modules/auth/server/permissions";

export async function PATCH(request: Request) {
  try {
    const user = await getCurrentAuthUser();
    if (!user) return NextResponse.json({ message: "Authentication required." }, { status: 401 });
    if (!hasPermission(user, "settings.update")) return NextResponse.json({ message: "Permission denied." }, { status: 403 });
    const parsedBody = await readJsonBody(request);
    if (!parsedBody.ok) return NextResponse.json({ message: "A valid JSON body is required." }, { status: 400 });
    const body = parsedBody.value as { name?: unknown };
    const name = typeof body.name === "string" ? body.name.trim() : "";
    if (!name || name.length > 255) return NextResponse.json({ message: "Name must be between 1 and 255 characters." }, { status: 400 });
    await db.update(usersTable).set({ name, modifiedAt: new Date() }).where(eq(usersTable.userId, user.id));
    await invalidateUserDataCache(user.id, "auth");
    return NextResponse.json({ data: { name } });
  } catch (error) {
    console.error("Unable to update profile", error);
    return NextResponse.json({ message: "Unable to update profile." }, { status: 500 });
  }
}
