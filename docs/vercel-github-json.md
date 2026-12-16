# Vercel Blob and GitHub JSON

The site is a static frontend in `public/` with Vercel Functions in `api/`. Public Vercel Blob URLs serve images. Projects and site content are stored as JSON in this GitHub repository; admin saves commit updated JSON files to the configured branch.

## Vercel environment variables

- `ADMIN_PASSWORD` — a strong, unique admin password.
- `ADMIN_SESSION_SECRET` — a random secret of at least 32 characters.
- `GITHUB_CONTENT_TOKEN` — a fine-grained token scoped to this repository with **Contents: Read and write** permission.
- `GITHUB_CONTENT_REPOSITORY` — repository in `owner/repository` format.
- `GITHUB_CONTENT_BRANCH` — branch for admin commits, normally `main`.
- `NIQUDB_STORE_ID` or `BLOB_READ_WRITE_TOKEN` — credentials for server-side Vercel Blob uploads.

Keep all tokens in Vercel environment variables or the ignored local `.env.local` file. Never commit token values or send them in chat.

When an admin is signed in, the content APIs read the latest JSON from GitHub. Public requests use the JSON bundled with the current deployment. An admin save creates a GitHub commit; the connected Vercel project deploys that commit. The token must be allowed to write directly to the configured branch.

Login throttling is best-effort and in-memory per serverless instance. Keep the admin password strong and enable Vercel's deployment protection and account security features.

## Content files

- `public/content/projects.json` — project register.
- `public/content/site-content.json` — settings and staff profiles.
- `public/content/blob-media-manifest.json` — mapping from former local image paths to public Blob URLs.

Site images are stored in the `niqu/media-library/` prefix of the public Blob store. The local `public/media/` directory is not required for deployment.

## Local checks

Run `npm test` for session, login-throttling, and GitHub content API tests. Use `node --env-file=.env.local` when running local server functions that require environment variables.
