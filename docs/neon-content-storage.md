# Neon content storage

The site is a static frontend in `public/` with Vercel Functions in `api/`. Neon stores editable projects and site-content JSON documents; Vercel Blob stores public images. The public API reads the latest Neon documents without a deployment.

## Step-by-step Neon setup

1. Create a Neon project and database.
2. Run [`../database/schema.sql`](../database/schema.sql) in the Neon SQL Editor. The API expects the `niqu_content_documents` table and its `projects` and `site-content` document keys.
3. Copy the Neon connection string, preferably the pooled connection string.
4. Set `DATABASE_URL` in the ignored local `.env.local` file and in Vercel's **Production**, **Preview**, and **Development** environments.
5. Set `ADMIN_PASSWORD` and a random `ADMIN_SESSION_SECRET` of at least 32 characters. `BLOB_READ_WRITE_TOKEN` is used for image uploads only; `NIQUDB_STORE_ID` is optional for Blob media operations.
6. Restart `vercel dev` locally or redeploy the Vercel project after changing environment variables.
7. Sign in at `/admin/`, make a small content edit, save, and verify it on the public site.

Image uploads still require a Vercel Blob store. Connect the correct Blob store to this Vercel project. The SDK uses Vercel's project-linked OIDC credentials when available and otherwise falls back to `BLOB_READ_WRITE_TOKEN`. If an upload reports access denied, refresh the token from that store for the deployment environment and redeploy. The admin reports a sanitized provider error to distinguish invalid credentials from other upload failures.

Never commit credentials or send them in chat.

## Data reads and migration

Admin write requests require a valid admin session. With `DATABASE_URL` configured, the API reads and writes Neon. If a Neon document does not exist yet, it reads the checked-in JSON fallback. Without `DATABASE_URL`, the public API can read fallback content, but admin saves report that database configuration is required.

The Contact page uses the fixed NIQU Google Maps location. The admin editor changes the street-address text but does not change the map location.

Login throttling is best-effort and in-memory per serverless instance. Keep the admin password strong and enable Vercel's deployment protection and account security features.

## Content files

- `public/content/projects.json` — fallback project register.
- `public/content/site-content.json` — fallback settings and staff profiles.
- `public/content/blob-media-manifest.json` — mapping from former local image paths to public Blob URLs.
- `database/schema.sql` — Neon content table schema.

Site images are stored in the public Blob store. The local `public/media/` directory is not required for deployment.

## Local checks

Run `npm test` for session, login-throttling, and content API tests. Use `vercel dev` to exercise local API routes; Vercel CLI reads `.env.local`.
