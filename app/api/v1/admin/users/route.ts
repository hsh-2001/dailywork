import { asc, eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import db from "@/db/db";
import { permissionsTable, userPermissionsTable } from "@/db/tables/permissions";
import { usersTable } from "@/db/tables/users";
import { getCurrentAuthUser } from "@/lib/auth/current-user";
import { invalidateUserDataCache } from "@/lib/temp-cache";
import { ApiResponse } from "@/shares/types/apiResponse";
import { readJsonBody } from "@/app/api/utils/request";

export async function GET() {
  try {
    const currentUser = await getCurrentAuthUser();
    if (!currentUser) return ApiResponse.failed("Authentication required", "UNAUTHORIZED", 401);
    if (currentUser.role !== "ADMIN") return ApiResponse.failed("Administrator access required", "FORBIDDEN", 403);

    const [users, permissions, assignments] = await Promise.all([
      db.select({
        userId: usersTable.userId,
        username: usersTable.username,
        email: usersTable.email,
        name: usersTable.name,
        role: usersTable.role,
        isActive: usersTable.isActive,
        isUseBonus: usersTable.isUseBonus,
        createdAt: usersTable.createdAt,
      }).from(usersTable).orderBy(asc(usersTable.email)),
      db.select({
        key: permissionsTable.key,
        label: permissionsTable.label,
        description: permissionsTable.description,
        isAdminOnly: permissionsTable.isAdminOnly,
        sortOrder: permissionsTable.sortOrder,
      }).from(permissionsTable).orderBy(asc(permissionsTable.sortOrder)),
      db.select({
        userId: userPermissionsTable.userId,
        key: permissionsTable.key,
      }).from(userPermissionsTable)
        .innerJoin(permissionsTable, eq(permissionsTable.id, userPermissionsTable.permissionId)),
    ]);

    const permissionsByUser = new Map<string, string[]>();
    for (const assignment of assignments) {
      const keys = permissionsByUser.get(assignment.userId) ?? [];
      keys.push(assignment.key);
      permissionsByUser.set(assignment.userId, keys);
    }

    return ApiResponse.success({
      users: users.filter((user) => user.userId).map((user) => ({
        ...user,
        userId: user.userId!,
        role: user.role === "ADMIN" || user.email.toLowerCase() === "senghong.acleda@gmail.com" ? "ADMIN" as const : "USER" as const,
        permissions: user.role === "ADMIN" || user.email.toLowerCase() === "senghong.acleda@gmail.com"
          ? permissions.map(({ key }) => key)
          : permissionsByUser.get(user.userId!) ?? [],
        createdAt: user.createdAt.toISOString(),
      })),
      permissions,
    }, "Users retrieved successfully");
  } catch (error) {
    console.error("Unable to load admin user list", error);
    return ApiResponse.failed("Unable to load users", "DB_ERROR", 500);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const currentUser = await getCurrentAuthUser();
    if (!currentUser) return ApiResponse.failed("Authentication required", "UNAUTHORIZED", 401);
    if (currentUser.role !== "ADMIN") return ApiResponse.failed("Administrator access required", "FORBIDDEN", 403);

    const parsedBody = await readJsonBody(request);
    if (!parsedBody.ok || typeof parsedBody.value !== "object" || parsedBody.value === null || Array.isArray(parsedBody.value)) {
      return ApiResponse.failed("A user update is required", "INVALID_INPUT", 400);
    }
    const body = parsedBody.value as Record<string, unknown>;
    const userId = body.userId;
    const name = body.name;
    const isActive = body.isActive;
    const requestedPermissions = body.permissions;
    if (typeof userId !== "string" || !userId.trim()) {
      return ApiResponse.failed("A valid user is required", "INVALID_INPUT", 400);
    }
    if (name !== undefined && (typeof name !== "string" || !name.trim() || name.trim().length > 255)) {
      return ApiResponse.failed("Name must be between 1 and 255 characters", "INVALID_INPUT", 400);
    }
    if (isActive !== undefined && typeof isActive !== "boolean") {
      return ApiResponse.failed("Account status is invalid", "INVALID_INPUT", 400);
    }

    const [target] = await db.select({ userId: usersTable.userId, email: usersTable.email, role: usersTable.role })
      .from(usersTable).where(eq(usersTable.userId, userId)).limit(1);
    if (!target?.userId) return ApiResponse.failed("User not found", "NOT_FOUND", 404);
    const targetIsAdmin = target.role === "ADMIN" || target.email.toLowerCase() === "senghong.acleda@gmail.com";
    if (targetIsAdmin && isActive === false) {
      return ApiResponse.failed("The administrator account cannot be disabled", "INVALID_INPUT", 400);
    }

    let grantedPermissions: string[] | undefined;
    if (requestedPermissions !== undefined) {
      if (!Array.isArray(requestedPermissions) || requestedPermissions.some((key) => typeof key !== "string")) {
        return ApiResponse.failed("Permission selection is invalid", "INVALID_INPUT", 400);
      }
      if (targetIsAdmin) {
        return ApiResponse.failed("Administrator permissions cannot be edited", "INVALID_INPUT", 400);
      }
      const available = await db.select({ id: permissionsTable.id, key: permissionsTable.key })
        .from(permissionsTable).where(eq(permissionsTable.isAdminOnly, false));
      const availableKeys = new Set(available.map(({ key }) => key));
      grantedPermissions = [...new Set(requestedPermissions as string[])];
      if (grantedPermissions.some((key) => !availableKeys.has(key))) {
        return ApiResponse.failed("Permission selection is invalid", "INVALID_INPUT", 400);
      }
      if (!grantedPermissions.includes("dashboard.view") || !grantedPermissions.includes("settings.view")) {
        return ApiResponse.failed("Dashboard and settings access must remain enabled", "INVALID_INPUT", 400);
      }
      for (const moduleKey of ["daily-tracking", "money-records", "overtime", "settings"]) {
        const hasModuleAction = grantedPermissions.some((key) => key.startsWith(`${moduleKey}.`) && key !== `${moduleKey}.view`);
        if (hasModuleAction && !grantedPermissions.includes(`${moduleKey}.view`)) {
          return ApiResponse.failed("View access is required for other actions", "INVALID_INPUT", 400);
        }
      }
      await db.delete(userPermissionsTable).where(eq(userPermissionsTable.userId, userId));
      const selected = available.filter(({ key }) => grantedPermissions?.includes(key));
      if (selected.length > 0) {
        await db.insert(userPermissionsTable).values(selected.map(({ id }) => ({ userId, permissionId: id }))).onConflictDoNothing();
      }
    }

    const updatedFields: {
      name?: string;
      isActive?: boolean;
      isUseBonus?: boolean;
      modifiedAt: Date;
    } = { modifiedAt: new Date() };
    if (typeof name === "string") updatedFields.name = name.trim();
    if (typeof isActive === "boolean") updatedFields.isActive = isActive;
    if (grantedPermissions) updatedFields.isUseBonus = grantedPermissions.includes("overtime.view");

    const [updated] = await db.update(usersTable).set(updatedFields)
      .where(eq(usersTable.userId, userId))
      .returning({
        userId: usersTable.userId,
        username: usersTable.username,
        email: usersTable.email,
        name: usersTable.name,
        role: usersTable.role,
        isActive: usersTable.isActive,
        isUseBonus: usersTable.isUseBonus,
        createdAt: usersTable.createdAt,
      });
    await invalidateUserDataCache(userId, "auth");

    const finalPermissions = targetIsAdmin
      ? (await db.select({ key: permissionsTable.key }).from(permissionsTable)).map(({ key }) => key)
      : grantedPermissions ?? (await db.select({ key: permissionsTable.key })
        .from(userPermissionsTable)
        .innerJoin(permissionsTable, eq(permissionsTable.id, userPermissionsTable.permissionId))
        .where(eq(userPermissionsTable.userId, userId))).map(({ key }) => key);

    return ApiResponse.success({
      ...updated,
      role: targetIsAdmin ? "ADMIN" as const : "USER" as const,
      permissions: finalPermissions,
      createdAt: updated.createdAt.toISOString(),
    }, "User updated successfully");
  } catch (error) {
    console.error("Unable to update admin managed user", error);
    return ApiResponse.failed("Unable to update user", "DB_ERROR", 500);
  }
}
