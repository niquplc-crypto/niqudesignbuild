import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { sendJson } from "./http.js";

const SESSION_LIFETIME_SECONDS = 12 * 60 * 60;

function cookieName() {
  return process.env.NODE_ENV === "production" ? "__Host-niqu_admin" : "niqu_admin";
}

function signature(expiresAt) {
  return createHmac("sha256", process.env.ADMIN_SESSION_SECRET)
    .update(expiresAt)
    .digest("base64url");
}

function parseCookies(header = "") {
  return Object.fromEntries(header.split(";").map((part) => {
    const separator = part.indexOf("=");
    if (separator < 0) return ["", ""];
    return [part.slice(0, separator).trim(), part.slice(separator + 1).trim()];
  }).filter(([name]) => name));
}

export function isAdminConfigured() {
  return Boolean(
    process.env.ADMIN_PASSWORD
    && process.env.ADMIN_SESSION_SECRET
    && process.env.ADMIN_SESSION_SECRET.length >= 32,
  );
}

export function passwordMatches(password) {
  const expected = process.env.ADMIN_PASSWORD || "";
  const suppliedHash = createHash("sha256").update(password).digest();
  const expectedHash = createHash("sha256").update(expected).digest();
  return timingSafeEqual(suppliedHash, expectedHash);
}

export function createSessionCookie() {
  const expiresAt = String(Math.floor(Date.now() / 1000) + SESSION_LIFETIME_SECONDS);
  const value = `${expiresAt}.${signature(expiresAt)}`;
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${cookieName()}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${SESSION_LIFETIME_SECONDS}${secure}`;
}

export function clearSessionCookie() {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${cookieName()}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0${secure}`;
}

export function hasAdminSession(request) {
  if (!isAdminConfigured()) return false;
  const token = parseCookies(request.headers.cookie)[cookieName()];
  if (!token) return false;
  const [expiresAt, suppliedSignature] = token.split(".");
  if (!/^\d+$/.test(expiresAt || "") || Number(expiresAt) <= Math.floor(Date.now() / 1000)) {
    return false;
  }
  const expected = Buffer.from(signature(expiresAt));
  const supplied = Buffer.from(suppliedSignature || "");
  return expected.length === supplied.length && timingSafeEqual(expected, supplied);
}

export function requireAdmin(request, response) {
  if (hasAdminSession(request)) return true;
  sendJson(response, 401, { error: "Sign in to continue." });
  return false;
}
