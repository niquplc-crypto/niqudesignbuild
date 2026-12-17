import { get, put } from "@vercel/blob";

const CONTENT_PREFIX = "niqu/site-data";

export class BlobContentError extends Error {
  constructor(message, status = 502, options) {
    super(message, options);
    this.name = "BlobContentError";
    this.status = status;
  }
}

export function isBlobContentConfigured() {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN?.trim());
}

export function safeBlobErrorDetail(error) {
  const detail = error instanceof Error
    ? error.message.replace(/^Vercel Blob:\s*/i, "")
    : "Unknown Vercel Blob error.";
  return detail
    .replace(/\bvercel_blob_[\w-]+\b/gi, "[redacted-token]")
    .replace(/\bBearer\s+\S+/gi, "Bearer [redacted]")
    .replace(/\b(token|authorization)\s*[:=]\s*\S+/gi, "$1=[redacted]")
    .slice(0, 300) || "Unknown Vercel Blob error.";
}

export async function readBlobJson(fileName, fallback) {
  if (!isBlobContentConfigured()) return { value: fallback, source: "repository" };

  let blob;
  try {
    blob = await get(`${CONTENT_PREFIX}/${fileName}`, {
      access: "public",
      useCache: false,
      ...getBlobOptions(),
    });
  } catch (error) {
    throw new BlobContentError("Could not read content from Vercel Blob.", 502, { cause: error });
  }
  if (!blob) return { value: fallback, source: "repository" };

  try {
    return {
      value: JSON.parse(await new Response(blob.stream).text()),
      source: "blob",
    };
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw new BlobContentError("Stored content in Vercel Blob is invalid JSON.", 502, { cause: error });
    }
    throw new BlobContentError("Could not read content from Vercel Blob.", 502, { cause: error });
  }
}

export async function writeBlobJson(fileName, value) {
  const content = `${JSON.stringify(value, null, 2)}\n`;
  try {
    await put(`${CONTENT_PREFIX}/${fileName}`, content, {
      access: "public",
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType: "application/json",
      cacheControlMaxAge: 60,
      ...getBlobOptions(),
    });
  } catch (error) {
    if (error instanceof BlobContentError) throw error;
    throw new BlobContentError(`Could not save content to Vercel Blob: ${safeBlobErrorDetail(error)}`, 502, { cause: error });
  }
}

function getBlobOptions() {
  const token = process.env.BLOB_READ_WRITE_TOKEN?.trim();
  if (!token) {
    throw new BlobContentError("Set BLOB_READ_WRITE_TOKEN in Vercel to enable content saves.", 503);
  }

  const storeId = process.env.NIQUDB_STORE_ID || process.env.BLOB_STORE_ID;
  return { token, ...(storeId ? { storeId } : {}) };
}
