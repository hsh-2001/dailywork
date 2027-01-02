import { and, asc, eq, inArray } from "drizzle-orm";
import { NextResponse } from "next/server";
import db from "@/db/db";
import { menusTable, permissionsTable } from "@/modules/auth/db/tables/permissions";
import { getCurrentAuthUser } from "@/modules/auth/server/current-user";
import { clearSession, setSession } from "@/modules/auth/server/server";

export async function GET() {
  const user = await getCurrentAuthUser();
  if (!user) {
    await clearSession();
    return NextResponse.json({ data: null });
  }
  await setSession(user.id);

  const menus = await db
    .select({
      key: menusTable.key,
      label: menusTable.label,
      mobileLabel: menusTable.mobileLabel,
      href: menusTable.href,
      icon: menusTable.icon,
      section: menusTable.section,
      sortOrder: menusTable.sortOrder,
      permissionKey: permissionsTable.key,
    })
    .from(menusTable)
    .innerJoin(permissionsTable, eq(permissionsTable.id, menusTable.permissionId))
    .where(user.role === "ADMIN"
      ? eq(menusTable.isActive, true)
      : and(eq(menusTable.isActive, true), inArray(permissionsTable.key, user.permissions)))
    .orderBy(asc(menusTable.sortOrder));

  return NextResponse.json({ data: { ...user, menus } });
}
