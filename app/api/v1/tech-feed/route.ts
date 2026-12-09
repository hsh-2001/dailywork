import db from "@/db/db";
import { techFeedSettingsTable } from "@/db/tables/tech_feed_settings";
import { getCurrentAuthUser } from "@/lib/auth/current-user";
import { ApiResponse } from "@/shares/types/apiResponse";
import { eq } from "drizzle-orm";

const defaults = { enabled: false, youtubeEnabled: true, xEnabled: false, topics: "Java Programming, Spring Boot, DevOps", intervalMinutes: 60 };
const configuredSources = () => ({
  xConfigured: Boolean(process.env.X_BEARER_TOKEN),
});

export async function GET() {
  try {
    const user = await getCurrentAuthUser();
    if (!user) return ApiResponse.failed("Authentication required", "UNAUTHORIZED", 401);
    const [settings] = await db.select().from(techFeedSettingsTable).where(eq(techFeedSettingsTable.userId, user.id)).limit(1);
    return ApiResponse.success({ settings: { ...defaults, ...settings }, ...configuredSources() });
  } catch (error) {
    console.error("Unable to load tech feed settings", error);
    return ApiResponse.failed("Unable to load tech feed settings", "DB_ERROR", 500);
  }
}

export async function PUT(request: Request) {
  try {
    const user = await getCurrentAuthUser();
    if (!user) return ApiResponse.failed("Authentication required", "UNAUTHORIZED", 401);
    let input: Record<string, unknown>;
    try { input = await request.json() as Record<string, unknown>; } catch { return ApiResponse.failed("Valid JSON is required", "INVALID_INPUT", 400); }
    const topics = typeof input.topics === "string" ? [...new Set(input.topics.split(/[\n,]+/).map((topic) => topic.trim()).filter(Boolean))] : [];
    if (!topics.length || topics.length > 10 || topics.some((topic) => topic.length > 80)) return ApiResponse.failed("Add 1 to 10 topics, each up to 80 characters.", "INVALID_TOPICS", 400);
    if (typeof input.enabled !== "boolean" || typeof input.youtubeEnabled !== "boolean" || typeof input.xEnabled !== "boolean" || ![15, 30, 60, 180, 360].includes(Number(input.intervalMinutes))) return ApiResponse.failed("Check the feed switches and scan interval.", "INVALID_SETTINGS", 400);
    if (!input.youtubeEnabled && !input.xEnabled) return ApiResponse.failed("Select YouTube, X, or both.", "NO_SOURCES", 400);
    const [settings] = await db.insert(techFeedSettingsTable).values({
      userId: user.id, enabled: input.enabled, youtubeEnabled: input.youtubeEnabled, xEnabled: input.xEnabled,
      topics: topics.join(", "), intervalMinutes: Number(input.intervalMinutes), nextCheckAt: new Date(), updatedAt: new Date(),
    }).onConflictDoUpdate({ target: techFeedSettingsTable.userId, set: {
      enabled: input.enabled, youtubeEnabled: input.youtubeEnabled, xEnabled: input.xEnabled,
      topics: topics.join(", "), intervalMinutes: Number(input.intervalMinutes), nextCheckAt: new Date(), updatedAt: new Date(),
    } }).returning();
    return ApiResponse.success({ settings, ...configuredSources() }, "Tech feed settings saved.");
  } catch (error) {
    console.error("Unable to save tech feed settings", error);
    return ApiResponse.failed("Unable to save tech feed settings", "DB_ERROR", 500);
  }
}
