import test from "node:test";
import assert from "node:assert/strict";
import {
  clearLoginAttempts,
  getLoginBlock,
  recordFailedLogin,
} from "../api/_lib/login-attempts.js";

test("login attempts block after five failures and expire", () => {
  const ipHash = `test-${Date.now()}`;
  const now = 1_800_000_000_000;

  for (let attempt = 1; attempt < 5; attempt += 1) {
    assert.equal(recordFailedLogin(ipHash, now + attempt), 0);
  }
  assert.equal(recordFailedLogin(ipHash, now + 5), 900);
  assert.equal(getLoginBlock(ipHash, now + 1_005), 899);
  assert.equal(getLoginBlock(ipHash, now + 15 * 60 * 1000 + 6), 0);
  assert.equal(recordFailedLogin(ipHash, now + 15 * 60 * 1000 + 7), 0);
  clearLoginAttempts(ipHash);
});
