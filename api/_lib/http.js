export function sendJson(response, status, value, headers = {}) {
  response.status(status);
  response.setHeader("Content-Type", "application/json; charset=utf-8");
  response.setHeader("Cache-Control", "no-store");
  for (const [name, content] of Object.entries(headers)) {
    response.setHeader(name, content);
  }
  response.end(JSON.stringify(value));
}

export async function readJson(request, maxBytes = 1024 * 1024) {
  if (request.body !== undefined) {
    if (Buffer.isBuffer(request.body)) {
      if (request.body.length > maxBytes) throw new RangeError("Request body is too large.");
      return JSON.parse(request.body.toString("utf8"));
    }
    if (typeof request.body === "string") {
      if (Buffer.byteLength(request.body, "utf8") > maxBytes) throw new RangeError("Request body is too large.");
      return JSON.parse(request.body);
    }
    return request.body;
  }

  const chunks = [];
  let length = 0;
  for await (const chunk of request) {
    length += chunk.length;
    if (length > maxBytes) throw new RangeError("Request body is too large.");
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

export function isSameOrigin(request) {
  const origin = request.headers.origin;
  const host = request.headers.host;
  const protocol = request.headers["x-forwarded-proto"] || "http";
  if (!origin || !host) return false;
  try {
    return new URL(origin).origin === `${protocol}://${host}`;
  } catch {
    return false;
  }
}

export function methodNotAllowed(response, allowed) {
  sendJson(response, 405, { error: "Method not allowed." }, { Allow: allowed });
}
