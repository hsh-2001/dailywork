import { eq } from "drizzle-orm";
import db from "@/db/db";
import { permissionsTable, userPermissionsTable } from "@/modules/auth/db/tables/permissions";
import type { AdminRole } from "@/modules/users/dtos/adminUser";

export type PermissionKey =
  | "dashboard.view"
  | "daily-tracking.view"
  | "daily-tracking.create"
  | "daily-tracking.update"
  | "daily-tracking.delete"
  | "money-records.view"
  | "money-records.create"
  | "money-records.update"
  | "money-records.delete"
  | "overtime.view"
  | "overtime.create"
  | "overtime.update"
  | "overtime.delete"
  | "settings.view"
  | "settings.update"
  | "users.manage";

export type PermissionAction = "view" | "create" | "update" | "delete";
export type PermissionModule = "daily-tracking" | "money-records" | "overtime" | "settings";

export type AuthenticatedUserPermissions = {
  role: AdminRole;
  permissions: string[];
};

export const isAdmin = (user: Pick<AuthenticatedUserPermissions, "role">) => user.role === "ADMIN";

export function hasPermission(user: AuthenticatedUserPermissions, permission: PermissionKey) {
  return isAdmin(user) || user.permissions.includes(permission);
}

export function canPerform(user: AuthenticatedUserPermissions, module: PermissionModule, action: PermissionAction) {
  if (action === "view") return hasPermission(user, `${module}.view` as PermissionKey);
  return hasPermission(user, `${module}.view` as PermissionKey) &&
    hasPermission(user, `${module}.${action}` as PermissionKey);
}

export function canUseBonusFeatures(user: AuthenticatedUserPermissions) {
  return hasPermission(user, "overtime.view");
}

export async function getUserPermissionKeys(userId: string, role: AdminRole) {
  const rows = role === "ADMIN"
    ? await db.select({ key: permissionsTable.key }).from(permissionsTable)
    : await db
      .select({ key: permissionsTable.key })
      .from(userPermissionsTable)
      .innerJoin(permissionsTable, eq(permissionsTable.id, userPermissionsTable.permissionId))
      .where(eq(userPermissionsTable.userId, userId));
  return rows.map(({ key }) => key);
}

export async function grantDefaultUserPermissions(userId: string) {
  const permissions = await db
    .select({ id: permissionsTable.id, key: permissionsTable.key })
    .from(permissionsTable)
    .where(eq(permissionsTable.isAdminOnly, false));
  const defaultPermissions = permissions.filter(({ key }) => !key.startsWith("overtime."));
  if (defaultPermissions.length === 0) return;
  await db.insert(userPermissionsTable)
    .values(defaultPermissions.map(({ id }) => ({ userId, permissionId: id })))
    .onConflictDoNothing();
}
