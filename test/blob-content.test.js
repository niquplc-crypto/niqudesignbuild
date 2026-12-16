import test from "node:test";
import assert from "node:assert/strict";
import { readBlobJson, writeBlobJson } from "../api/_lib/blob-content.js";

test("Blob JSON reads fall back to checked-in data before the first save", async (context) => {
  withoutBlobToken(context);
  const fallback = { projects: [] };

  assert.deepEqual(await readBlobJson("projects.json", fallback), {
    value: fallback,
    source: "repository",
  });
});

test("Blob JSON saves explain when the storage token is missing", async (context) => {
  withoutBlobToken(context);

  await assert.rejects(
    writeBlobJson("projects.json", []),
    {
      status: 503,
      message: "Set BLOB_READ_WRITE_TOKEN in Vercel to enable content saves.",
    },
  );
});

function withoutBlobToken(context) {
  const token = process.env.BLOB_READ_WRITE_TOKEN;
  delete process.env.BLOB_READ_WRITE_TOKEN;
  context.after(() => {
    if (token === undefined) delete process.env.BLOB_READ_WRITE_TOKEN;
    else process.env.BLOB_READ_WRITE_TOKEN = token;
  });
}
