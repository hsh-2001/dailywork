import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { readJsonBody } from "@/lib/api/request";
import db from "@/db/db";
import { usersTable } from "@/modules/auth/db/tables/users";
import { hashPassword } from "@/modules/auth/server/password";
import { setSession } from "@/modules/auth/server/server";
import { grantDefaultUserPermissions } from "@/modules/auth/server/permissions";

export async function POST(request: Request) {
  try {
    const parsedBody = await readJsonBody(request);
    if (!parsedBody.ok) return NextResponse.json({ message: "A valid JSON body is required." }, { status: 400 });
    const body = parsedBody.value as { name?: unknown; email?: unknown; password?: unknown };
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";
    if (!name || name.length > 255 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 255 || password.length < 6 || password.length > 1024) {
      return NextResponse.json({ message: "Enter a valid name, email, and password of at least 6 characters." }, { status: 400 });
    }
    const [existing] = await db.select({ id: usersTable.id }).from(usersTable).where(eq(usersTable.email, email)).limit(1);
    if (existing) return NextResponse.json({ message: "An account already exists for this email." }, { status: 409 });

    const userId = randomUUID();
    await db.insert(usersTable).values({
      userId,
      username: email,
      email,
      name,
      password: await hashPassword(password),
    });
    await grantDefaultUserPermissions(userId);
    await setSession(userId);
    return NextResponse.json({ data: { id: userId, email, name } }, { status: 201 });
  } catch (error) {
    console.error("Unable to create password account", error);
    return NextResponse.json({ message: "Unable to create account." }, { status: 500 });
  }
}
