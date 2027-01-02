import { getCloudflareContext } from "@opennextjs/cloudflare";

const receiptTypes = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "application/pdf",
]);

function getBucket() {
  try {
    const bucket = getCloudflareContext().env.SPENDING_RECEIPTS;
    if (bucket) return bucket;
  } catch {
    // Local Next.js development can run without Cloudflare bindings.
  }

  if (process.env.NODE_ENV === "production") {
    throw new Error("The SPENDING_RECEIPTS Cloudflare R2 binding is not configured.");
  }
  return undefined;
}

export function decodeReceiptDataUrl(dataUrl: string) {
  const match = /^data:(image\/(?:png|jpeg|webp)|application\/pdf);base64,([A-Za-z0-9+/]+={0,2})$/.exec(dataUrl);
  if (!match || !receiptTypes.has(match[1])) throw new Error("Receipt data is invalid.");
  const binary = atob(match[2]);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return { contentType: match[1], bytes };
}

export async function storeExpenseReceipt(userId: string, dataUrl: string) {
  const bucket = getBucket();
  if (!bucket) return { objectKey: null, receiptDataUrl: dataUrl };

  const { contentType, bytes } = decodeReceiptDataUrl(dataUrl);
  const objectKey = `spending-receipts/${encodeURIComponent(userId)}/${crypto.randomUUID()}`;
  await bucket.put(objectKey, bytes, { httpMetadata: { contentType } });
  return { objectKey, receiptDataUrl: null };
}

export async function deleteStoredExpenseReceipt(objectKey: string | null | undefined) {
  if (!objectKey) return;
  const bucket = getBucket();
  if (bucket) await bucket.delete(objectKey);
}

export async function getStoredExpenseReceipt(objectKey: string) {
  const bucket = getBucket();
  if (!bucket) return null;
  return bucket.get(objectKey);
}
