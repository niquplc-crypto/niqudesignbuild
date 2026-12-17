import fs from "node:fs/promises";
import path from "node:path";
import { put } from "@vercel/blob";
import sharp from "sharp";
import { isContentDatabaseConfigured, readContentDocument, writeContentDocument } from "../api/_lib/content-database.js";

const manifestPath = "public/content/blob-media-manifest.json";
const contentPaths = [
  "public/content/projects.json",
  "public/content/site-content.json",
];
const token = process.env.BLOB_READ_WRITE_TOKEN?.trim();
if (!token) {
  throw new Error("Set BLOB_READ_WRITE_TOKEN in .env.local or the environment before running image optimization.");
}

const storeId = process.env.NIQUDB_STORE_ID || process.env.BLOB_STORE_ID;
const blobOptions = { token, access: "public", ...(storeId ? { storeId } : {}) };
const manifest = JSON.parse(await fs.readFile(manifestPath, "utf8"));
const replacements = new Map();
const entries = Object.entries(manifest);
let optimized = 0;
let skipped = 0;

for (let start = 0; start < entries.length; start += 4) {
  const batch = entries.slice(start, start + 4);
  await Promise.all(batch.map(async ([mediaPath, sourceUrl]) => {
    if (!/\.(jpe?g)$/i.test(sourceUrl)) {
      skipped += 1;
      return;
    }
    try {
      const response = await fetch(sourceUrl);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const input = Buffer.from(await response.arrayBuffer());
      const output = await sharp(input)
        .rotate()
        .resize({
          width: 1600,
          height: 1600,
          fit: "inside",
          withoutEnlargement: true,
        })
        .webp({ quality: 82, effort: 5 })
        .toBuffer();

      if (output.length >= input.length) {
        skipped += 1;
        return;
      }

      const cleanName = path.basename(mediaPath).replace(/\.(jpe?g)$/i, ".webp");
      const directory = path.posix.dirname(mediaPath).replace(/^\/?/, "");
      const destination = `niqu/media-library-optimized/${directory}/${cleanName}`;
      const blob = await put(destination, output, {
        ...blobOptions,
        addRandomSuffix: false,
        allowOverwrite: true,
        contentType: "image/webp",
        cacheControlMaxAge: 60 * 60 * 24 * 365,
      });
      replacements.set(sourceUrl, blob.url);
      manifest[mediaPath] = blob.url;
      optimized += 1;
      console.log(`Optimized ${mediaPath}: ${input.length} -> ${output.length} bytes`);
    } catch (error) {
      skipped += 1;
      console.error(`Skipped ${mediaPath}: ${error.message}`);
    }
  }));
}

await fs.writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);

for (const filePath of contentPaths) {
  const content = JSON.parse(await fs.readFile(filePath, "utf8"));
  replaceUrls(content, replacements);
  await fs.writeFile(filePath, `${JSON.stringify(content, null, 2)}\n`);
}

if (isContentDatabaseConfigured()) {
  for (const [documentKey, fileName] of [
    ["projects", "projects.json"],
    ["site-content", "site-content.json"],
  ]) {
    const localFallback = JSON.parse(await fs.readFile(`public/content/${fileName}`, "utf8"));
    const { value, source } = await readContentDocument(documentKey, localFallback);
    if (source !== "repository") replaceUrls(value, replacements);
    if (replacements.size || source === "repository") {
      await writeContentDocument(documentKey, value);
    }
  }
} else {
  console.warn("Live Neon content was not updated; set DATABASE_URL to sync optimized image URLs.");
}

console.log(`Image optimization complete: ${optimized} optimized, ${skipped} skipped.`);

function replaceUrls(value, urls) {
  if (typeof value === "string") {
    for (const [oldUrl, newUrl] of urls) {
      if (value.includes(oldUrl)) return newUrl ? value.split(oldUrl).join(newUrl) : value;
    }
    return value;
  }
  if (Array.isArray(value)) {
    for (let index = 0; index < value.length; index += 1) {
      value[index] = replaceUrls(value[index], urls);
    }
    return value;
  }
  if (value && typeof value === "object") {
    for (const [key, entry] of Object.entries(value)) {
      value[key] = replaceUrls(entry, urls);
    }
  }
  return value;
}
