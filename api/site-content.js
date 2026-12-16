import seedContent from "../public/content/site-content.json" with { type: "json" };
import { hasAdminSession, requireAdmin } from "./_lib/auth.js";
import {
  GitHubContentError,
  isGitHubContentConfigured,
  readGitHubJson,
  writeGitHubJson,
} from "./_lib/github-content.js";
import { isSameOrigin, methodNotAllowed, readJson, sendJson } from "./_lib/http.js";

const SITE_CONTENT_FILE = "public/content/site-content.json";

export default async function handler(request, response) {
  if (request.method === "GET") return getSiteContent(request, response);
  if (request.method === "PUT") return updateSiteContent(request, response);
  return methodNotAllowed(response, "GET, PUT");
}

async function getSiteContent(request, response) {
  try {
    const fromGitHub = hasAdminSession(request) && isGitHubContentConfigured();
    const content = fromGitHub ? await readGitHubJson(SITE_CONTENT_FILE) : seedContent;
    return sendJson(response, 200, {
      settings: withoutAdminPassword(content.settings),
      staff: content.staff,
      source: fromGitHub ? "github" : "repository",
    });
  } catch (error) {
    console.error("Site content load failed:", error);
    const status = error instanceof GitHubContentError ? error.status : 502;
    return sendJson(response, status, { error: error.message || "Could not load site content from GitHub." });
  }
}

async function updateSiteContent(request, response) {
  if (!isSameOrigin(request)) return sendJson(response, 403, { error: "Request origin is not allowed." });
  if (!requireAdmin(request, response)) return;

  try {
    const body = await readJson(request, 2 * 1024 * 1024);
    if (!body?.settings || typeof body.settings !== "object" || Array.isArray(body.settings)
      || !Array.isArray(body.staff) || body.staff.length > 200) {
      return sendJson(response, 400, { error: "Site settings and a staff list are required." });
    }
    const ids = new Set();
    for (const profile of body.staff) {
      if (!profile || typeof profile !== "object" || Array.isArray(profile)
        || typeof profile.id !== "string" || !profile.id.trim()
        || typeof profile.name !== "string") {
        return sendJson(response, 400, { error: "Each staff profile needs an ID and name." });
      }
      if (ids.has(profile.id)) return sendJson(response, 400, { error: "Staff profile IDs must be unique." });
      ids.add(profile.id);
    }

    const settings = withoutAdminPassword(body.settings);
    const content = { ...seedContent, settings, staff: body.staff };
    await writeGitHubJson(SITE_CONTENT_FILE, content, "Update site content from admin");
    return sendJson(response, 200, { settings, staff: body.staff, source: "github" });
  } catch (error) {
    if (error instanceof RangeError || error instanceof SyntaxError) {
      return sendJson(response, 400, { error: "Invalid site-content update." });
    }
    console.error("Site content save failed:", error);
    const status = error instanceof GitHubContentError ? error.status : 502;
    return sendJson(response, status, { error: error.message || "Could not save site content to GitHub." });
  }
}

function withoutAdminPassword(settings) {
  const { adminPassword, ...safeSettings } = settings || {};
  return safeSettings;
}
