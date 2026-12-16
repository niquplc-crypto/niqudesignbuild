import { clearSessionCookie } from "../_lib/auth.js";
import { isSameOrigin, methodNotAllowed, sendJson } from "../_lib/http.js";

export default function handler(request, response) {
  if (request.method !== "POST") return methodNotAllowed(response, "POST");
  if (!isSameOrigin(request)) return sendJson(response, 403, { error: "Request origin is not allowed." });
  return sendJson(response, 200, { authenticated: false }, {
    "Set-Cookie": clearSessionCookie(),
  });
}
