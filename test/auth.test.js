import test from "node:test";
import assert from "node:assert/strict";
import {
  createSessionCookie,
  hasAdminSession,
  passwordMatches,
} from "../api/_lib/auth.js";

test("admin password comparison and signed session cookie", () => {
  process.env.ADMIN_PASSWORD = "test-password";
  process.env.ADMIN_SESSION_SECRET = "test-session-secret-with-more-than-32-bytes";
  process.env.NODE_ENV = "test";

  assert.equal(passwordMatches("test-password"), true);
  assert.equal(passwordMatches("wrong-password"), false);

  const cookie = createSessionCookie().split(";")[0];
  const request = { headers: { cookie } };
  assert.equal(hasAdminSession(request), true);
  assert.equal(hasAdminSession({ headers: { cookie: `${cookie}tampered` } }), false);
});

test("session verification rejects expired sessions", () => {
  process.env.ADMIN_PASSWORD = "test-password";
  process.env.ADMIN_SESSION_SECRET = "test-session-secret-with-more-than-32-bytes";
  process.env.NODE_ENV = "test";

  assert.equal(hasAdminSession({ headers: { cookie: "niqu_admin=1.invalid" } }), false);
});
