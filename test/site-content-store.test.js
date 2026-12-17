import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { runInNewContext } from "node:vm";

const source = await readFile(new URL("../public/site-content-store.js", import.meta.url), "utf8");
const window = {};
runInNewContext(source, { window });

test("legacy contact addresses populate the Google Maps location", () => {
  const settings = window.SiteContentStore.normalizeSettings({
    contactAddress: "22 Djibuti Street\nAddis Ababa, Ethiopia",
  });

  assert.equal(settings.contactMapLocation, "22 Djibuti Street\nAddis Ababa, Ethiopia");
});

test("Google Maps preview and search URLs encode multiline locations", () => {
  const location = "22 Djibuti Street\nAddis Ababa, Ethiopia";

  assert.equal(
    window.SiteContentStore.googleMapsEmbedUrl(location),
    "https://maps.google.com/maps?q=22%20Djibuti%20Street%2C%20Addis%20Ababa%2C%20Ethiopia&output=embed",
  );
  assert.equal(
    window.SiteContentStore.googleMapsSearchUrl(location),
    "https://www.google.com/maps/search/?api=1&query=22%20Djibuti%20Street%2C%20Addis%20Ababa%2C%20Ethiopia",
  );
  assert.equal(window.SiteContentStore.googleMapsEmbedUrl("  "), "");
});
