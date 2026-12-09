import db from "@/db/db";
import { techFeedSettingsTable } from "@/db/tables/tech_feed_settings";
import { getCurrentAuthUser } from "@/lib/auth/current-user";
import { ApiResponse } from "@/shares/types/apiResponse";
import { eq } from "drizzle-orm";
import { cacheUserData, invalidateUserDataCache } from "@/lib/temp-cache";

const currentYear = new Date().getUTCFullYear();
const defaults = { enabled: false, youtubeEnabled: true, xEnabled: false, topics: "Java Programming, Spring Boot, DevOps", telegramChatId: "", youtubeYear: currentYear, intervalMinutes: 60 };
const configuredSources = () => ({
  xConfigured: Boolean(process.env.X_BEARER_TOKEN),
});

export async function GET() {
  try {
    const user = await getCurrentAuthUser();
    if (!user) return ApiResponse.failed("Authentication required", "UNAUTHORIZED", 401);
    const settings = await cacheUserData(user.id, "tech-feed-settings", "current", async () => {
      const [saved] = await db.select().from(techFeedSettingsTable).where(eq(techFeedSettingsTable.userId, user.id)).limit(1);
      return { ...defaults, ...saved, telegramChatId: saved?.telegramChatId ?? "", youtubeYear: saved?.youtubeYear ?? currentYear };
    });
    return ApiResponse.success({ settings, ...configuredSources() });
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
    const telegramChatId = typeof input.telegramChatId === "string" ? input.telegramChatId.trim() : "";
    const youtubeYear = input.youtubeYear === undefined ? currentYear : Number(input.youtubeYear);
    if (!topics.length || topics.length > 10 || topics.some((topic) => topic.length > 80)) return ApiResponse.failed("Add 1 to 10 topics, each up to 80 characters.", "INVALID_TOPICS", 400);
    if (telegramChatId.length > 255 || (telegramChatId !== "" && !/^(?:-?\d+|@[A-Za-z0-9_]{5,32})$/.test(telegramChatId))) return ApiResponse.failed("Enter a Telegram group ID or public @username.", "INVALID_TELEGRAM_DESTINATION", 400);
    if (!Number.isInteger(youtubeYear) || youtubeYear < 2005 || youtubeYear > currentYear) return ApiResponse.failed(`Choose a YouTube upload year from 2005 to ${currentYear}.`, "INVALID_YOUTUBE_YEAR", 400);
    if (typeof input.enabled !== "boolean" || typeof input.youtubeEnabled !== "boolean" || typeof input.xEnabled !== "boolean" || ![15, 30, 60, 180, 360].includes(Number(input.intervalMinutes))) return ApiResponse.failed("Check the feed switches and scan interval.", "INVALID_SETTINGS", 400);
    if (!input.youtubeEnabled && !input.xEnabled) return ApiResponse.failed("Select YouTube, X, or both.", "NO_SOURCES", 400);
    const [settings] = await db.insert(techFeedSettingsTable).values({
      userId: user.id, enabled: input.enabled, youtubeEnabled: input.youtubeEnabled, xEnabled: input.xEnabled,
      topics: topics.join(", "), telegramChatId: telegramChatId || null, youtubeYear, intervalMinutes: Number(input.intervalMinutes), nextCheckAt: new Date(), updatedAt: new Date(),
    }).onConflictDoUpdate({ target: techFeedSettingsTable.userId, set: {
      enabled: input.enabled, youtubeEnabled: input.youtubeEnabled, xEnabled: input.xEnabled,
      topics: topics.join(", "), telegramChatId: telegramChatId || null, youtubeYear, intervalMinutes: Number(input.intervalMinutes), nextCheckAt: new Date(), updatedAt: new Date(),
    } }).returning();
    await invalidateUserDataCache(user.id, "tech-feed-settings");
    return ApiResponse.success({ settings, ...configuredSources() }, "Tech feed settings saved.");
  } catch (error) {
    console.error("Unable to save tech feed settings", error);
    return ApiResponse.failed("Unable to save tech feed settings", "DB_ERROR", 500);
  }
}
