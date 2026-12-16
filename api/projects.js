import seedProjects from "../public/content/projects.json" with { type: "json" };
import { requireAdmin } from "./_lib/auth.js";
import { BlobContentError, readBlobJson, writeBlobJson } from "./_lib/blob-content.js";
import { isSameOrigin, methodNotAllowed, readJson, sendJson } from "./_lib/http.js";

const PROJECTS_FILE = "projects.json";

export default async function handler(request, response) {
  if (request.method === "GET") return getProjects(request, response);
  if (request.method === "PUT") return updateProjects(request, response);
  return methodNotAllowed(response, "GET, PUT");
}

async function getProjects(request, response) {
  try {
    const { value: projects, source } = await readBlobJson(PROJECTS_FILE, seedProjects);
    return sendJson(response, 200, {
      projects,
      source,
    });
  } catch (error) {
    console.error("Project load failed:", error);
    const status = error instanceof BlobContentError ? error.status : 502;
    return sendJson(response, status, { error: error.message || "Could not load projects from Vercel Blob." });
  }
}

async function updateProjects(request, response) {
  if (!isSameOrigin(request)) return sendJson(response, 403, { error: "Request origin is not allowed." });
  if (!requireAdmin(request, response)) return;

  try {
    const body = await readJson(request, 3 * 1024 * 1024);
    if (!Array.isArray(body?.projects) || body.projects.length > 500) {
      return sendJson(response, 400, { error: "Projects must be a list of no more than 500 records." });
    }
    const ids = new Set();
    for (const project of body.projects) {
      if (!project || typeof project !== "object" || Array.isArray(project)
        || typeof project.id !== "string" || !project.id.trim()
        || typeof project.title !== "string" || !project.title.trim()
        || typeof project.category !== "string") {
        return sendJson(response, 400, { error: "Each project needs an ID, title and category." });
      }
      if (ids.has(project.id)) return sendJson(response, 400, { error: "Project IDs must be unique." });
      ids.add(project.id);
    }

    await writeBlobJson(PROJECTS_FILE, body.projects);
    return sendJson(response, 200, { projects: body.projects, source: "blob" });
  } catch (error) {
    if (error instanceof RangeError || error instanceof SyntaxError) {
      return sendJson(response, 400, { error: "Invalid project update." });
    }
    console.error("Project save failed:", error);
    const status = error instanceof BlobContentError ? error.status : 502;
    return sendJson(response, status, { error: error.message || "Could not save projects to Vercel Blob." });
  }
}
