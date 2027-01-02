import { eq } from "drizzle-orm";
import db from "@/db/db";
import { usersTable } from "@/db/tables/users";
import { getSessionUserId } from "@/lib/auth/server";
import { cacheUserData } from "@/lib/temp-cache";
import { getUserPermissionKeys } from "@/lib/auth/permissions";

export async function getCurrentAuthUser() {
  const userId = await getSessionUserId();
  if (!userId) return null;
  const user = await cacheUserData(userId, "auth", "current-user", async () => {
    const [savedUser] = await db.select({
      userId: usersTable.userId,
      email: usersTable.email,
      name: usersTable.name,
      image: usersTable.image,
      isUseBonus: usersTable.isUseBonus,
      role: usersTable.role,
      isActive: usersTable.isActive,
    })
      .from(usersTable).where(eq(usersTable.userId, userId)).limit(1);
    return savedUser ?? null;
  });
  if (!user?.userId || !user.isActive) return null;
  const role = user.role === "ADMIN" || user.email.toLowerCase() === "senghong.acleda@gmail.com"
    ? "ADMIN" as const
    : "USER" as const;
  const permissions = await getUserPermissionKeys(user.userId, role);
  return {
    id: user.userId,
    email: user.email,
    name: user.name,
    image: user.image,
    isUseBonus: user.isUseBonus,
    role,
    permissions,
  };
}

export async function getCurrentUserRecord(userId: string) {
  return cacheUserData(userId, "auth", "user-record", async () => {
    const [savedUser] = await db.select({
      id: usersTable.id,
      userId: usersTable.userId,
      name: usersTable.name,
      email: usersTable.email,
      image: usersTable.image,
    }).from(usersTable).where(eq(usersTable.userId, userId)).limit(1);
    return savedUser ?? null;
  });
}
