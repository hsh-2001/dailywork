import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import db from "@/db/db";
import { usersTable } from "@/db/tables/users";
import { verifyPassword } from "@/lib/auth/password";
import { setSession } from "@/lib/auth/server";

export async function POST(request: Request) {
  try {
    const body = await request.json() as { email?: unknown; password?: unknown };
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";
    if (!email || !password || email.length > 255 || password.length > 1024) {
      return NextResponse.json({ message: "Invalid email or password." }, { status: 401 });
    }
    const [user] = await db.select().from(usersTable).where(eq(usersTable.email, email)).limit(1);
    if (!user || !await verifyPassword(password, user.password)) {
      return NextResponse.json({ message: "Invalid email or password." }, { status: 401 });
    }
    if (!user.userId) {
      return NextResponse.json({ message: "This account needs to be linked to a Daily Work profile." }, { status: 409 });
    }
    await setSession(user.userId);
    return NextResponse.json({ data: { id: user.userId, email: user.email, name: user.name } });
  } catch (error) {
    console.error("Unable to sign in with password", error);
    return NextResponse.json({ message: "Unable to sign in." }, { status: 500 });
  }
}
