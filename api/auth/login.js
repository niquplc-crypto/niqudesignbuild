import { createSessionCookie, isAdminConfigured, passwordMatches } from "../_lib/auth.js";
import { isSameOrigin, methodNotAllowed, readJson, sendJson } from "../_lib/http.js";
import {
  clearLoginAttempts,
  getLoginBlock,
  loginAttemptKey,
  recordFailedLogin,
} from "../_lib/login-attempts.js";

export default async function handler(request, response) {
  if (request.method !== "POST") return methodNotAllowed(response, "POST");
  if (!isSameOrigin(request)) return sendJson(response, 403, { error: "Request origin is not allowed." });
  if (!isAdminConfigured()) {
    return sendJson(response, 503, { error: "Admin authentication is not configured." });
  }

  try {
    const body = await readJson(request, 8 * 1024);
    if (typeof body?.password !== "string" || body.password.length > 512) {
      return sendJson(response, 400, { error: "Enter a valid password." });
    }
    const ipHash = loginAttemptKey(request);
    const retryAfter = getLoginBlock(ipHash);
    if (retryAfter) {
      return sendJson(response, 429, { error: "Too many sign-in attempts. Try again later." }, {
        "Retry-After": String(retryAfter),
      });
    }
    if (!passwordMatches(body.password)) {
      const blockedFor = recordFailedLogin(ipHash);
      if (blockedFor) {
        return sendJson(response, 429, { error: "Too many sign-in attempts. Try again later." }, {
          "Retry-After": String(blockedFor),
        });
      }
      return sendJson(response, 401, { error: "Incorrect password. Try again." });
    }
    clearLoginAttempts(ipHash);
    return sendJson(response, 200, { authenticated: true }, {
      "Set-Cookie": createSessionCookie(),
    });
  } catch (error) {
    if (error instanceof RangeError || error instanceof SyntaxError) {
      return sendJson(response, 400, { error: "Invalid sign-in request." });
    }
    console.error("Admin login failed:", error);
    return sendJson(response, 500, { error: "Could not sign in." });
  }
}
