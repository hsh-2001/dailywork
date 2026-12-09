import db from "@/db/db";
import { techFeedSettingsTable } from "@/db/tables/tech_feed_settings";
import { techFeedItemsTable } from "@/db/tables/tech_feed_items";
import { waterReminderSettingsTable } from "@/db/tables/water_reminder_settings";
import { and, eq, inArray, lte, sql } from "drizzle-orm";

type FeedItem = { id: string; source: "YouTube" | "X"; title: string; url: string; author: string; publishedAt: string };
const esc = (value: string) => value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

function extractInitialData(html: string): unknown {
  const marker = html.indexOf("ytInitialData =");
  if (marker < 0) throw new Error("YouTube search page did not include search data.");
  const start = html.indexOf("{", marker);
  if (start < 0) throw new Error("YouTube search data was malformed.");
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let index = start; index < html.length; index += 1) {
    const char = html[index];
    if (inString) {
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === '"') inString = false;
      continue;
    }
    if (char === '"') inString = true;
    else if (char === "{") depth += 1;
    else if (char === "}" && --depth === 0) return JSON.parse(html.slice(start, index + 1));
  }
  throw new Error("YouTube search data was incomplete.");
}

function textFrom(value: unknown): string {
  if (!value || typeof value !== "object") return "";
  const text = value as { simpleText?: unknown; runs?: Array<{ text?: unknown }> };
  if (typeof text.simpleText === "string") return text.simpleText;
  return Array.isArray(text.runs) ? text.runs.map((run) => typeof run.text === "string" ? run.text : "").join("") : "";
}

function publicationDateFromRelativeAge(value: string, now = new Date()): Date | null {
  const normalized = value.trim().replace(/^(?:streamed|premiered|published)\s+/i, "");
  if (/^yesterday$/i.test(normalized)) {
    const date = new Date(now);
    date.setUTCDate(date.getUTCDate() - 1);
    return date;
  }
  const match = /^(\d+|a|an)\s+(second|minute|hour|day|week|month|year)s?\s+ago$/i.exec(normalized);
  if (!match) return null;
  const amount = match[1] === "a" || match[1] === "an" ? 1 : Number(match[1]);
  const unit = match[2].toLowerCase();
  const date = new Date(now);
  if (unit === "second") date.setUTCSeconds(date.getUTCSeconds() - amount);
  else if (unit === "minute") date.setUTCMinutes(date.getUTCMinutes() - amount);
  else if (unit === "hour") date.setUTCHours(date.getUTCHours() - amount);
  else if (unit === "day") date.setUTCDate(date.getUTCDate() - amount);
  else if (unit === "week") date.setUTCDate(date.getUTCDate() - amount * 7);
  else if (unit === "month") {
    const day = date.getUTCDate();
    date.setUTCDate(1);
    date.setUTCMonth(date.getUTCMonth() - amount);
    const lastDay = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
    date.setUTCDate(Math.min(day, lastDay));
  } else {
    date.setUTCFullYear(date.getUTCFullYear() - amount);
  }
  return date;
}

function findVideoRenderers(value: unknown, found: Array<Record<string, unknown>> = []): Array<Record<string, unknown>> {
  if (Array.isArray(value)) {
    for (const item of value) findVideoRenderers(item, found);
  } else if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    if (record.videoRenderer && typeof record.videoRenderer === "object") found.push(record.videoRenderer as Record<string, unknown>);
    for (const child of Object.values(record)) findVideoRenderers(child, found);
  }
  return found;
}

async function findYouTube(topic: string, targetYear: number): Promise<FeedItem[]> {
  const url = new URL("https://www.youtube.com/results");
  url.searchParams.set("search_query", topic);
  url.searchParams.set("hl", "en");
  const response = await fetch(url, {
    signal: AbortSignal.timeout(12_000),
    headers: { "User-Agent": "Mozilla/5.0 (compatible; DailyWorkTechFeed/1.0)" },
  });
  if (!response.ok) throw new Error(`YouTube public search returned ${response.status}`);

  const data = extractInitialData(await response.text());
  const now = new Date();
  return findVideoRenderers(data).flatMap((video) => {
    const videoId = typeof video.videoId === "string" ? video.videoId : "";
    const title = textFrom(video.title);
    const publishedAt = publicationDateFromRelativeAge(textFrom(video.publishedTimeText), now);
    // YouTube's page can mix evergreen results with current uploads. Only accept
    // results whose visible upload age resolves to the selected year.
    if (!videoId || !title || !publishedAt || publishedAt.getUTCFullYear() !== targetYear) return [];
    return [{
      id: `youtube:${videoId}`,
      source: "YouTube" as const,
      title,
      url: `https://www.youtube.com/watch?v=${videoId}`,
      author: textFrom(video.ownerText),
      publishedAt: publishedAt.toISOString(),
    }];
  }).slice(0, 5);
}

async function findX(topic: string): Promise<FeedItem[]> {
  const token = process.env.X_BEARER_TOKEN;
  if (!token) throw new Error("X search needs the X_BEARER_TOKEN server secret.");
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
  if (!due.length) return;

  const userIds = due.map(({ userId }) => userId);
  const destinations = await db.select({
    userId: waterReminderSettingsTable.userId,
    chatId: waterReminderSettingsTable.telegramChatId,
    telegramEnabled: waterReminderSettingsTable.telegramEnabled,
  }).from(waterReminderSettingsTable).where(inArray(waterReminderSettingsTable.userId, userIds));
  const destinationByUser = new Map(destinations.map((destination) => [destination.userId, destination]));
  const nextCheckByUser = new Map<string, Date>();
  const candidates: Array<{ userId: string; chatId: string; item: FeedItem; deliveryId: string }> = [];

  for (const settings of due) {
    try {
      const destination = destinationByUser.get(settings.userId);
      const feedChatId = settings.telegramChatId?.trim();
      const sharedChatId = destination?.chatId?.trim() || process.env.TELEGRAM_CHAT_ID?.trim();
      const chatId = feedChatId || sharedChatId;
      if (!chatId || (!feedChatId && !destination?.telegramEnabled)) throw new Error("Set a Tech Feed Telegram group or enable Telegram delivery and save a destination in Settings → Telegram.");
      const topics = settings.topics.split(",").map((topic) => topic.trim()).filter(Boolean).slice(0, 10);
      const youtubeYear = settings.youtubeYear ?? new Date().getUTCFullYear();
      const searches = topics.flatMap((topic) => [
        ...(settings.youtubeEnabled ? [{ source: "YouTube", topic, promise: findYouTube(topic, youtubeYear) }] : []),
        ...(settings.xEnabled ? [{ source: "X", topic, promise: findX(topic) }] : []),
      ]);
      const results = await Promise.allSettled(searches.map(({ promise }) => promise));
      const items = results.flatMap((result) => result.status === "fulfilled" ? result.value : []);
      const failures = results.flatMap((result, index) => result.status === "rejected"
        ? [{ source: searches[index].source, topic: searches[index].topic, error: result.reason }]
        : []);
      if (failures.length) console.error("Tech feed source searches failed", { userId: settings.userId, failures });
      if (items.length === 0 && failures.length) throw new Error("All enabled tech feed searches failed.");
      const now = Date.now();
      nextCheckByUser.set(settings.userId, new Date(now + settings.intervalMinutes * 60_000));
      for (const item of items) {
        const date = item.publishedAt ? new Date(item.publishedAt) : null;
        if (item.source === "YouTube" && (!date || !Number.isFinite(date.getTime()) || date.getUTCFullYear() !== youtubeYear)) continue;
        if (item.source === "X" && date && Number.isFinite(date.getTime()) && date.getTime() < now - 48 * 60 * 60 * 1000) continue;
        // A video may match multiple users' topics, so track delivery per user.
        candidates.push({ userId: settings.userId, chatId, item, deliveryId: `${settings.userId}:${item.id}` });
      }
    } catch (error) {
      console.error("Tech feed scan failed", { userId: settings.userId, error });
      nextCheckByUser.set(settings.userId, new Date(Date.now() + 15 * 60_000));
    }
  }

  if (candidates.length) {
    const uniqueCandidates = [...new Map(candidates.map((candidate) => [candidate.deliveryId, candidate])).values()];
    const deliveryIds = uniqueCandidates.map(({ deliveryId }) => deliveryId);
    const existing = await db.select({ id: techFeedItemsTable.id }).from(techFeedItemsTable).where(inArray(techFeedItemsTable.id, deliveryIds));
    const existingIds = new Set(existing.map(({ id }) => id));
    const delivered: Array<{ id: string; userId: string }> = [];
    for (const candidate of uniqueCandidates) {
      if (existingIds.has(candidate.deliveryId)) continue;
      try {
        const { item } = candidate;
        const message = `🆕 <b>${esc(item.source)} · ${esc(item.title.slice(0, 900))}</b>${item.author ? `\nBy ${esc(item.author)}` : ""}\n<a href="${esc(item.url)}">Open post</a>`;
        await send(candidate.chatId, message);
        delivered.push({ id: candidate.deliveryId, userId: candidate.userId });
      } catch (error) {
        console.error("Tech feed delivery failed", { userId: candidate.userId, error });
        nextCheckByUser.set(candidate.userId, new Date(Date.now() + 15 * 60_000));
      }
    }
    if (delivered.length) await db.insert(techFeedItemsTable).values(delivered).onConflictDoNothing();
  }

  if (nextCheckByUser.size) {
    const schedules = [...nextCheckByUser.entries()];
    const cases = schedules.map(([userId, nextCheckAt]) => sql`WHEN ${userId} THEN ${nextCheckAt}`);
    await db.update(techFeedSettingsTable).set({
      nextCheckAt: sql`CASE ${techFeedSettingsTable.userId} ${sql.join(cases, sql` `)} END`,
    }).where(inArray(techFeedSettingsTable.userId, schedules.map(([userId]) => userId)));
  }
}
