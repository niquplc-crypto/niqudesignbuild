import { createHmac } from "node:crypto";

const MAX_ATTEMPTS = 5;
const WINDOW_MS = 15 * 60 * 1000;
const BLOCK_MS = 15 * 60 * 1000;
const MAX_TRACKED_ADDRESSES = 10_000;
const attemptsByAddress = new Map();

export function loginAttemptKey(request) {
  const forwarded = request.headers["x-forwarded-for"];
  const realIp = request.headers["x-real-ip"];
  const ip = (typeof realIp === "string" ? realIp : "")
    || (typeof forwarded === "string" ? forwarded.split(",").pop().trim() : "")
    || "unknown";
  return createHmac("sha256", process.env.ADMIN_SESSION_SECRET).update(ip).digest("hex");
}

export function getLoginBlock(ipHash, now = Date.now()) {
  const record = attemptsByAddress.get(ipHash);
  if (!record) return 0;
  if (record.blockedUntil > now) return Math.ceil((record.blockedUntil - now) / 1000);
  if (now - record.windowStartedAt >= WINDOW_MS || record.blockedUntil) {
    attemptsByAddress.delete(ipHash);
  }
  return 0;
}

export function recordFailedLogin(ipHash, now = Date.now()) {
  const current = attemptsByAddress.get(ipHash);
  const record = current && now - current.windowStartedAt < WINDOW_MS
    ? current
    : { attempts: 0, windowStartedAt: now, blockedUntil: 0 };
  record.attempts += 1;
  if (record.attempts >= MAX_ATTEMPTS) record.blockedUntil = now + BLOCK_MS;
  attemptsByAddress.set(ipHash, record);
  pruneOldEntries(now);
  return record.blockedUntil > now ? Math.ceil((record.blockedUntil - now) / 1000) : 0;
}

export function clearLoginAttempts(ipHash) {
  attemptsByAddress.delete(ipHash);
}

function pruneOldEntries(now) {
  for (const [ipHash, record] of attemptsByAddress) {
    if (now - record.windowStartedAt >= WINDOW_MS && record.blockedUntil <= now) {
      attemptsByAddress.delete(ipHash);
    }
  }
  while (attemptsByAddress.size > MAX_TRACKED_ADDRESSES) {
    attemptsByAddress.delete(attemptsByAddress.keys().next().value);
  }
}
