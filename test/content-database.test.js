import test from "node:test";
import assert from "node:assert/strict";
import { readContentDocument, writeContentDocument } from "../api/_lib/content-database.js";

test("content reads use checked-in data when Neon is not configured", async (context) => {
  withoutStorageConfiguration(context);
  const fallback = { projects: [] };

  assert.deepEqual(await readContentDocument("projects", fallback), {
    value: fallback,
    source: "repository",
  });
});

test("content saves report missing Neon configuration explicitly", async (context) => {
  withoutStorageConfiguration(context);

  await assert.rejects(
    writeContentDocument("projects", []),
    {
      status: 503,
      message: "Set DATABASE_URL to a Neon connection string to enable admin saves.",
    },
  );
});

function withoutStorageConfiguration(context) {
  const databaseUrl = process.env.DATABASE_URL;
  delete process.env.DATABASE_URL;
  context.after(() => {
    if (databaseUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = databaseUrl;
  });
}
