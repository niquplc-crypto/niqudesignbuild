import test from "node:test";
import assert from "node:assert/strict";
import { writeGitHubJson } from "../api/_lib/github-content.js";

test("GitHub JSON saves update the existing file on the configured branch", async (context) => {
  const originalEnvironment = {
    token: process.env.GITHUB_CONTENT_TOKEN,
    repository: process.env.GITHUB_CONTENT_REPOSITORY,
    branch: process.env.GITHUB_CONTENT_BRANCH,
  };
  context.after(() => {
    restoreEnvironment("GITHUB_CONTENT_TOKEN", originalEnvironment.token);
    restoreEnvironment("GITHUB_CONTENT_REPOSITORY", originalEnvironment.repository);
    restoreEnvironment("GITHUB_CONTENT_BRANCH", originalEnvironment.branch);
    globalThis.fetch = originalFetch;
  });

  const originalFetch = globalThis.fetch;
  const calls = [];
  process.env.GITHUB_CONTENT_TOKEN = "test-token";
  process.env.GITHUB_CONTENT_REPOSITORY = "example/site";
  process.env.GITHUB_CONTENT_BRANCH = "main";
  globalThis.fetch = async (url, options = {}) => {
    calls.push({ url: String(url), options });
    const body = options.method === "PUT" ? { commit: { sha: "new-sha" } } : { sha: "old-sha" };
    return new Response(JSON.stringify(body), { status: options.method === "PUT" ? 201 : 200 });
  };

  const value = [{ id: "project-one" }];
  await writeGitHubJson("public/content/projects.json", value, "Update projects");

  assert.equal(calls.length, 2);
  assert.equal(new URL(calls[0].url).searchParams.get("ref"), "main");
  assert.equal(new URL(calls[1].url).searchParams.has("ref"), false);
  assert.equal(calls[1].options.method, "PUT");
  assert.equal(calls[1].options.headers.Authorization, "Bearer test-token");
  const request = JSON.parse(calls[1].options.body);
  assert.equal(request.sha, "old-sha");
  assert.equal(request.branch, "main");
  assert.equal(Buffer.from(request.content, "base64").toString("utf8"), `${JSON.stringify(value, null, 2)}\n`);
});

test("GitHub JSON saves fail clearly when the token is missing", async (context) => {
  const originalToken = process.env.GITHUB_CONTENT_TOKEN;
  context.after(() => restoreEnvironment("GITHUB_CONTENT_TOKEN", originalToken));
  delete process.env.GITHUB_CONTENT_TOKEN;

  await assert.rejects(
    writeGitHubJson("public/content/projects.json", [], "Update projects"),
    { status: 503, message: "Set GITHUB_CONTENT_TOKEN in Vercel to enable GitHub content saves." },
  );
});

function restoreEnvironment(name, value) {
  if (value === undefined) delete process.env[name];
  else process.env[name] = value;
}
