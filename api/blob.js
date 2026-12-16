import { put } from "@vercel/blob";
import { randomUUID } from "node:crypto";
import { requireAdmin } from "./_lib/auth.js";
import { isSameOrigin, methodNotAllowed, readJson, sendJson } from "./_lib/http.js";

const MAX_IMAGE_BYTES = 1.5 * 1024 * 1024;
const MAX_DATA_URL_LENGTH = Math.ceil(MAX_IMAGE_BYTES / 3) * 4 + 128;
const blobStoreId = process.env.NIQUDB_STORE_ID || process.env.BLOB_STORE_ID;

export default async function handler(request, response) {
  if (request.method !== "POST") return methodNotAllowed(response, "POST");
  if (!isSameOrigin(request)) return sendJson(response, 403, { error: "Request origin is not allowed." });
  if (!requireAdmin(request, response)) return;

  try {
    const body = await readJson(request, 4 * 1024 * 1024);
    if (typeof body?.dataUrl !== "string" || body.dataUrl.length > MAX_DATA_URL_LENGTH) {
      return sendJson(response, 413, { error: "Image is too large. Choose a smaller image and try again." });
    }
    const match = /^data:image\/(jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(body.dataUrl);
    if (!match) return sendJson(response, 400, { error: "Only optimized JPEG or WebP images can be uploaded." });

    const image = Buffer.from(match[2], "base64");
    if (!image.length || image.length > MAX_IMAGE_BYTES) {
      return sendJson(response, 413, { error: "Image is too large. Choose a smaller image and try again." });
    }
    const extension = match[1] === "webp" ? "webp" : "jpg";
    const blob = await put(`niqu/uploads/${randomUUID()}.${extension}`, image, {
      access: "public",
      token: process.env.BLOB_READ_WRITE_TOKEN,
      addRandomSuffix: false,
      contentType: match[1] === "webp" ? "image/webp" : "image/jpeg",
      cacheControlMaxAge: 60 * 60 * 24 * 365,
      storeId: blobStoreId,
    });
    return sendJson(response, 201, { url: blob.url });
  } catch (error) {
    if (error instanceof RangeError || error instanceof SyntaxError) {
      return sendJson(response, 400, { error: "Invalid image upload request." });
    }
    console.error("Blob upload failed:", error);
    return sendJson(response, 500, { error: "Could not upload the image to Vercel Blob." });
  }
}
