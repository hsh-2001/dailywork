import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { readJsonBody } from "@/lib/api/request";
import db from "@/db/db";
import { usersTable } from "@/modules/auth/db/tables/users";
import { verifyPassword } from "@/modules/auth/server/password";
import { setSession } from "@/modules/auth/server/server";

export async function POST(request: Request) {
  try {
    const parsedBody = await readJsonBody(request);
    if (!parsedBody.ok) return NextResponse.json({ message: "A valid JSON body is required." }, { status: 400 });
    const body = parsedBody.value as { email?: unknown; password?: unknown };
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";
    if (!email || !password || email.length > 255 || password.length > 1024) {
      return NextResponse.json({ message: "Invalid email or password." }, { status: 401 });
    }
    const [user] = await db.select().from(usersTable).where(eq(usersTable.email, email)).limit(1);
    if (!user || !user.isActive || !await verifyPassword(password, user.password)) {
      return NextResponse.json({ message: "Invalid email or password." }, { status: 401 });
    }
    if (!user.userId) {
      return NextResponse.json({ message: "This account needs to be linked to a Your Daily profile." }, { status: 409 });
    }
    await setSession(user.userId);
    return NextResponse.json({ data: { id: user.userId, email: user.email, name: user.name } });
  } catch (error) {
    console.error("Unable to sign in with password", error);
    return NextResponse.json({ message: "Unable to sign in." }, { status: 500 });
  }
}
