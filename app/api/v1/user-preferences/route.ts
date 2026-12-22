import { eq } from "drizzle-orm";
import { NextRequest } from "next/server";
import db from "@/db/db";
import { usersTable } from "@/db/tables/users";
import { getCurrentAuthUser } from "@/lib/auth/current-user";
import { invalidateUserDataCache } from "@/lib/temp-cache";
import { ApiResponse } from "@/shares/types/apiResponse";

export async function GET() {
  const user = await getCurrentAuthUser();
  if (!user) return ApiResponse.failed("Authentication required", "UNAUTHORIZED", 401);
  return ApiResponse.success({ isUseBonus: user.isUseBonus }, "User preferences retrieved successfully");
}

export async function PUT(request: NextRequest) {
  const user = await getCurrentAuthUser();
  if (!user) return ApiResponse.failed("Authentication required", "UNAUTHORIZED", 401);
  let body: unknown;
  try { body = await request.json(); } catch { return ApiResponse.failed("Invalid request body", "INVALID_INPUT", 400); }
  if (typeof body !== "object" || body === null || typeof (body as { isUseBonus?: unknown }).isUseBonus !== "boolean") {
    return ApiResponse.failed("isUseBonus must be a boolean", "INVALID_INPUT", 400);
  }
  const isUseBonus = (body as { isUseBonus: boolean }).isUseBonus;
  await db.update(usersTable).set({ isUseBonus, modifiedAt: new Date() }).where(eq(usersTable.userId, user.id));
  await invalidateUserDataCache(user.id, "auth");
  return ApiResponse.success({ isUseBonus }, "User preferences saved successfully");
}
