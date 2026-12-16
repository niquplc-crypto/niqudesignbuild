const DEFAULT_REPOSITORY = "niquplc-crypto/niqudesignbuild";

export class GitHubContentError extends Error {
  constructor(message, status = 502) {
    super(message);
    this.name = "GitHubContentError";
    this.status = status;
  }
}

export function isGitHubContentConfigured() {
  return Boolean(process.env.GITHUB_CONTENT_TOKEN?.trim());
}

export async function readGitHubJson(filePath) {
  const { readUrl, token } = getRequestConfig(filePath);
  const response = await requestGitHub(readUrl, token);
  const file = await response.json();
  if (file.encoding !== "base64" || typeof file.content !== "string") {
    throw new GitHubContentError("GitHub returned an unsupported content response.");
  }
  try {
    return JSON.parse(Buffer.from(file.content, "base64").toString("utf8"));
  } catch {
    throw new GitHubContentError("GitHub returned invalid JSON content.");
  }
}

export async function writeGitHubJson(filePath, value, message) {
  const { url, readUrl, token, branch } = getRequestConfig(filePath);
  const currentResponse = await requestGitHub(readUrl, token);
  const currentFile = await currentResponse.json();
  if (typeof currentFile.sha !== "string") {
    throw new GitHubContentError("GitHub did not return a file revision for the JSON document.");
  }

  const content = Buffer.from(`${JSON.stringify(value, null, 2)}\n`).toString("base64");
  await requestGitHub(url, token, {
    method: "PUT",
    body: JSON.stringify({
      message,
      content,
      branch,
      sha: currentFile.sha,
    }),
  });
}

function getRequestConfig(filePath) {
  const token = process.env.GITHUB_CONTENT_TOKEN?.trim();
  if (!token) {
    throw new GitHubContentError("Set GITHUB_CONTENT_TOKEN in Vercel to enable GitHub content saves.", 503);
  }

  const repository = process.env.GITHUB_CONTENT_REPOSITORY || DEFAULT_REPOSITORY;
  const [owner, name, ...extra] = repository.split("/");
  if (!owner || !name || extra.length) {
    throw new GitHubContentError("GITHUB_CONTENT_REPOSITORY must use owner/repository format.", 503);
  }

  const branch = process.env.GITHUB_CONTENT_BRANCH?.trim()
    || process.env.VERCEL_GIT_COMMIT_REF?.trim()
    || "main";
  const encodedPath = filePath.split("/").map(encodeURIComponent).join("/");
  const url = new URL(`https://api.github.com/repos/${owner}/${name}/contents/${encodedPath}`);
  const readUrl = new URL(url);
  readUrl.searchParams.set("ref", branch);
  return { url, readUrl, token, branch };
}

async function requestGitHub(url, token, options = {}) {
  const headers = {
    Accept: "application/vnd.github+json",
    Authorization: `Bearer ${token}`,
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "niqudesignbuild-content-admin",
  };
  if (options.body) headers["Content-Type"] = "application/json";
  const response = await fetch(url, { ...options, headers });
  if (response.ok) return response;

  const message = {
    401: "GitHub rejected the content token. Check that it is valid.",
    403: "GitHub denied access. Check the token's Contents read/write permission and API limits.",
    404: "GitHub could not find the repository, branch, or JSON file.",
    409: "The GitHub file changed during the save. Reload the admin and try again.",
    422: "GitHub rejected the commit. Check the token permission and branch protection.",
  }[response.status] || `GitHub content request failed (${response.status}).`;
  throw new GitHubContentError(message);
}
