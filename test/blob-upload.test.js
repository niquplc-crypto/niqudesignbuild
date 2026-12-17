import test from "node:test";
import assert from "node:assert/strict";
import { safeBlobErrorDetail } from "../api/blob.js";

test("Blob upload diagnostics preserve provider errors while redacting tokens", () => {
  assert.equal(
    safeBlobErrorDetail(new Error("Vercel Blob: Access denied, please provide a valid token for this resource.")),
    "Access denied, please provide a valid token for this resource.",
  );
  assert.equal(
    safeBlobErrorDetail(new Error("Vercel Blob: token=vercel_blob_rw_secret")),
    "token=[redacted]",
  );
});
