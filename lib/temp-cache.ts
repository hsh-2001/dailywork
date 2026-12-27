import { getCloudflareContext } from "@opennextjs/cloudflare";

const TTL_SECONDS = 24 * 60 * 60;
const inFlightUserDataLoads = new Map<string, Promise<unknown>>();
const userDataCacheVersions = new Map<string, number>();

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
    return await cache.get<T>(key, { type: "json", cacheTtl: 30 });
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

/** Replace a single-variant user-data snapshot from a scheduled Worker event. */
export async function writeUserDataCacheSnapshot<T>(
  cache: DailyWorkKvNamespace,
  userId: string,
  domain: string,
  variant: string,
  value: T,
): Promise<boolean> {
  const cacheKey = userDomainCacheKey(userId, domain);
  try {
    const serializedValue = JSON.parse(JSON.stringify(value)) as T;
    await cache.put(
      cacheKey,
      JSON.stringify({ [variant]: serializedValue }),
      { expirationTtl: TTL_SECONDS },
    );
    return true;
  } catch (error) {
    console.warn("Unable to seed scheduled user-data cache", error);
    return false;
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

function userDomainCacheKey(userId: string, domain: string) {
  return `daily-work:user:${userId}:${domain}`;
}

export async function cacheUserData<T>(
  userId: string,
  domain: string,
  variant: string,
  load: () => Promise<T>,
): Promise<T> {
  const cacheKey = userDomainCacheKey(userId, domain);
  const snapshot = await readTemporaryCache<Record<string, unknown>>(cacheKey);
  if (snapshot && Object.prototype.hasOwnProperty.call(snapshot, variant)) {
    return snapshot[variant] as T;
  }

  const loadKey = `${cacheKey}:${variant}`;
  const pending = inFlightUserDataLoads.get(loadKey) as Promise<T> | undefined;
  if (pending) return pending;

  const version = userDataCacheVersions.get(cacheKey) ?? 0;
  const request = (async () => {
    // Check again after the initial miss to share values written by a parallel load.
    const latestSnapshot = await readTemporaryCache<Record<string, unknown>>(cacheKey);
    if (latestSnapshot && Object.prototype.hasOwnProperty.call(latestSnapshot, variant)) {
      return latestSnapshot[variant] as T;
    }
    const loaded = await load();
    // Match the JSON types clients receive over HTTP (for example, Date -> string).
    const value = JSON.parse(JSON.stringify(loaded)) as T;
    if ((userDataCacheVersions.get(cacheKey) ?? 0) === version) {
      await writeTemporaryCache(cacheKey, { ...(latestSnapshot ?? {}), [variant]: value });
    }
    return value;
  })();
  inFlightUserDataLoads.set(loadKey, request);
  try {
    return await request;
  } finally {
    if (inFlightUserDataLoads.get(loadKey) === request) inFlightUserDataLoads.delete(loadKey);
  }
}

export async function invalidateUserDataCache(userId: string, domain: string): Promise<void> {
  const cacheKey = userDomainCacheKey(userId, domain);
  userDataCacheVersions.set(cacheKey, (userDataCacheVersions.get(cacheKey) ?? 0) + 1);
  await deleteTemporaryCache(cacheKey);
}

export async function invalidateCustomScheduleCache(userId: string): Promise<void> {
  await Promise.all([
    invalidateUserDataCache(userId, "custom-schedules"),
    invalidateUserDataCache(userId, "custom-schedules-d1"),
  ]);
}
