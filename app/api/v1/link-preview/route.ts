import { getCurrentAuthUser } from "@/modules/auth/server/current-user";
import { hasPermission } from "@/modules/auth/server/permissions";
import { ApiResponse } from "@/shares/types/apiResponse";

function safePublicUrl(value: string) {
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, "");
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    if (!host || host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal")) return null;
    // Do not allow IP literals, which could target private services.
    if (/^(\d{1,3}\.){3}\d{1,3}$/.test(host) || host.includes(":")) return null;
    url.username = "";
    url.password = "";
    return url;
  } catch {
    return null;
  }
}

function decodeEntities(value: string) {
  return value.replace(/&amp;/gi, "&").replace(/&quot;/gi, '"').replace(/&#39;|&apos;/gi, "'").replace(/&lt;/gi, "<").replace(/&gt;/gi, ">");
}

function getMeta(html: string, key: string) {
  const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const patterns = [
    new RegExp(`<meta\\b(?=[^>]*(?:property|name)=["']${escaped}["'])[^>]*content=["']([^"']*)["'][^>]*>`, "i"),
    new RegExp(`<meta\\b(?=[^>]*content=["']([^"']*)["'])[^>]*(?:property|name)=["']${escaped}["'][^>]*>`, "i"),
  ];
  for (const pattern of patterns) {
    const match = html.match(pattern);
    if (match?.[1]) return decodeEntities(match[1].trim());
  }
  return "";
}

async function readLimited(response: Response, maxBytes: number) {
  const reader = response.body?.getReader();
  if (!reader) return "";
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (total < maxBytes) {
    const { done, value } = await reader.read();
    if (done) break;
    const chunk = value.subarray(0, maxBytes - total);
    chunks.push(chunk);
    total += chunk.byteLength;
    if (chunk.byteLength < value.byteLength) break;
  }
  await reader.cancel().catch(() => undefined);
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) { merged.set(chunk, offset); offset += chunk.byteLength; }
  return new TextDecoder().decode(merged);
}

export async function GET(request: Request) {
  const user = await getCurrentAuthUser();
  if (!user) return ApiResponse.failed("Authentication required", "UNAUTHORIZED", 401);
    if (!hasPermission(user, "money-records.view")) return ApiResponse.failed("Permission denied", "FORBIDDEN", 403);

  const initial = safePublicUrl(new URL(request.url).searchParams.get("url") ?? "");
  if (!initial || initial.href.length > 2048) return ApiResponse.failed("Invalid URL", "INVALID_URL", 400);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);
  try {
    let url = initial;
    let response: Response | null = null;
    for (let redirect = 0; redirect <= 3; redirect += 1) {
      response = await fetch(url, {
        signal: controller.signal,
        redirect: "manual",
        headers: { Accept: "text/html,application/xhtml+xml", "User-Agent": "DailyWorkLinkPreview/1.0" },
      });
      if (response.status < 300 || response.status >= 400) break;
      const location = response.headers.get("location");
      if (!location || redirect === 3) return ApiResponse.failed("Link preview unavailable", "PREVIEW_UNAVAILABLE", 502);
      const next = safePublicUrl(new URL(location, url).href);
      if (!next) return ApiResponse.failed("Invalid redirect", "INVALID_URL", 400);
      url = next;
    }
    if (!response?.ok || !response.headers.get("content-type")?.includes("text/html")) {
      return ApiResponse.failed("Link preview unavailable", "PREVIEW_UNAVAILABLE", 502);
    }

    const html = await readLimited(response, 1_000_000);
    const title = getMeta(html, "og:title") || getMeta(html, "twitter:title") || decodeEntities(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.replace(/<[^>]*>/g, "").trim() ?? "");
    const description = getMeta(html, "og:description") || getMeta(html, "description") || getMeta(html, "twitter:description");
    const imageValue = getMeta(html, "og:image") || getMeta(html, "twitter:image");
    let image: string | null = null;
    if (imageValue) {
      try {
        const parsedImage = safePublicUrl(new URL(imageValue, url).href);
        if (parsedImage) image = parsedImage.href;
      } catch { /* Ignore malformed preview images. */ }
    }
    return ApiResponse.success({ title: title.slice(0, 300), description: description.slice(0, 500), image, url: url.href, siteName: getMeta(html, "og:site_name") || url.hostname });
  } catch {
    return ApiResponse.failed("Link preview unavailable", "PREVIEW_UNAVAILABLE", 502);
  } finally {
    clearTimeout(timeout);
  }
}
