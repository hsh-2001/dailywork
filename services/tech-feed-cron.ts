import db from "@/db/db";
import { techFeedSettingsTable } from "@/db/tables/tech_feed_settings";
import { techFeedItemsTable } from "@/db/tables/tech_feed_items";
import { waterReminderSettingsTable } from "@/db/tables/water_reminder_settings";
import { and, eq, lte } from "drizzle-orm";

type FeedItem = { id: string; source: "YouTube" | "X"; title: string; url: string; author: string; publishedAt: string };
const esc = (value: string) => value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

async function findYouTube(topic: string): Promise<FeedItem[]> {
  const url = new URL("https://www.youtube.com/feeds/videos.xml");
  url.searchParams.set("search_query", topic);
  const response = await fetch(url, { signal: AbortSignal.timeout(12_000), headers: { "User-Agent": "DailyWorkTechFeed/1.0" } });
  if (!response.ok) throw new Error(`YouTube feed returned ${response.status}`);
  const xml = await response.text();
  return [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].slice(0, 5).map(([, entry]) => {
    const value = (tag: string) => entry.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`))?.[1]?.replace(/<!\[CDATA\[|\]\]>/g, "").trim() ?? "";
    const link = entry.match(/<link[^>]+href="([^"]+)"/)?.[1] ?? "";
    return { id: `youtube:${value("videoId") || link}`, source: "YouTube" as const, title: value("title"), url: link, author: value("name"), publishedAt: value("published") };
  }).filter((item) => item.url && item.title);
}

async function findX(topic: string): Promise<FeedItem[]> {
  const token = process.env.X_BEARER_TOKEN;
  if (!token) return [];
  const url = new URL("https://api.x.com/2/tweets/search/recent");
  url.searchParams.set("query", `${topic} -is:retweet`);
  url.searchParams.set("max_results", "10");
  url.searchParams.set("tweet.fields", "created_at,author_id");
  url.searchParams.set("expansions", "author_id");
  url.searchParams.set("user.fields", "username,name");
  const response = await fetch(url, { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(12_000) });
  if (!response.ok) throw new Error(`X search returned ${response.status}`);
  const body = await response.json() as { data?: Array<{ id: string; text: string; created_at?: string; author_id?: string }>; includes?: { users?: Array<{ id: string; username: string; name: string }> } };
  return (body.data ?? []).map((post) => {
    const author = body.includes?.users?.find((user) => user.id === post.author_id);
    return { id: `x:${post.id}`, source: "X", title: post.text, url: `https://x.com/${author?.username ?? "i"}/status/${post.id}`, author: author?.name ?? "", publishedAt: post.created_at ?? "" };
  });
}

async function send(chatId: string, text: string) {
  const apiCenter = process.env.API_CENTER;
  const token = process.env.TELEGRAM_API_TOKEN;
  if (!apiCenter || !token) throw new Error("Telegram is not configured");
  const endpoint = new URL("/telegram/send", apiCenter);
  const response = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ chatId, text, parse_mode: "HTML", disable_web_page_preview: false }), signal: AbortSignal.timeout(12_000) });
  if (!response.ok) throw new Error(`Telegram delivery returned ${response.status}`);
}

export async function runTechFeed() {
  const due = await db.select().from(techFeedSettingsTable).where(and(eq(techFeedSettingsTable.enabled, true), lte(techFeedSettingsTable.nextCheckAt, new Date()))).limit(20);
  for (const settings of due) {
    try {
      const [destination] = await db.select({ chatId: waterReminderSettingsTable.telegramChatId, telegramEnabled: waterReminderSettingsTable.telegramEnabled }).from(waterReminderSettingsTable).where(eq(waterReminderSettingsTable.userId, settings.userId)).limit(1);
      const chatId = destination?.chatId?.trim() || process.env.TELEGRAM_CHAT_ID?.trim();
      if (!chatId || !destination?.telegramEnabled) throw new Error("Enable Telegram delivery and save a Telegram destination in Settings → Telegram.");
      const topics = settings.topics.split(",").map((topic) => topic.trim()).filter(Boolean).slice(0, 10);
      const results = await Promise.allSettled(topics.flatMap((topic) => [
        ...(settings.youtubeEnabled ? [findYouTube(topic)] : []),
        ...(settings.xEnabled && process.env.X_BEARER_TOKEN ? [findX(topic)] : []),
      ]));
      const items = results.flatMap((result) => result.status === "fulfilled" ? result.value : []);
      if (items.length === 0 && settings.xEnabled && !process.env.X_BEARER_TOKEN) throw new Error("X feed needs the X_BEARER_TOKEN server secret.");
      for (const item of items) {
        const [existing] = await db.select({ id: techFeedItemsTable.id }).from(techFeedItemsTable).where(eq(techFeedItemsTable.id, item.id)).limit(1);
        if (existing) continue;
        const date = item.publishedAt ? new Date(item.publishedAt) : null;
        if (date && Number.isFinite(date.getTime()) && date.getTime() < Date.now() - 48 * 60 * 60 * 1000) continue;
        const message = `🆕 <b>${esc(item.source)} · ${esc(item.title.slice(0, 900))}</b>${item.author ? `\nBy ${esc(item.author)}` : ""}\n<a href="${esc(item.url)}">Open post</a>`;
        await send(chatId, message);
        await db.insert(techFeedItemsTable).values({ id: item.id, userId: settings.userId }).onConflictDoNothing();
      }
      await db.update(techFeedSettingsTable).set({ nextCheckAt: new Date(Date.now() + settings.intervalMinutes * 60_000) }).where(eq(techFeedSettingsTable.userId, settings.userId));
    } catch (error) {
      console.error("Tech feed scan failed", { userId: settings.userId, error });
      await db.update(techFeedSettingsTable).set({ nextCheckAt: new Date(Date.now() + 15 * 60_000) }).where(eq(techFeedSettingsTable.userId, settings.userId));
    }
  }
}
