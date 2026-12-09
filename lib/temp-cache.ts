import { getCloudflareContext } from "@opennextjs/cloudflare";

const TTL_SECONDS = 24 * 60 * 60;

function getCache() {
  try {
    return getCloudflareContext().env.DAILY_WORK_CACHE;
  } catch {
    // Local Next.js development may not have Cloudflare bindings available.
    return undefined;
  }
}

export async function readTemporaryCache<T>(key: string): Promise<T | null> {
  const cache = getCache();
  if (!cache) return null;
  try {
    return await cache.get<T>(key, "json");
  } catch (error) {
    console.warn("Temporary Cloudflare cache read failed; using Neon", error);
    return null;
  }
}

export async function writeTemporaryCache<T>(key: string, value: T): Promise<void> {
  const cache = getCache();
  if (!cache) return;
  try {
    await cache.put(key, JSON.stringify(value), { expirationTtl: TTL_SECONDS });
  } catch (error) {
    console.warn("Temporary Cloudflare cache write failed", error);
  }
}

export async function deleteTemporaryCache(key: string): Promise<void> {
  const cache = getCache();
  if (!cache) return;
  try {
    await cache.delete(key);
  } catch (error) {
    console.warn("Temporary Cloudflare cache invalidation failed", error);
  }
}

export const waterTotalCacheKey = (userId: string, loggedOn: string) => `water-total:${userId}:${loggedOn}`;
export const wellnessProgressCacheKey = (userId: string) => `wellness-progress:${userId}`;
