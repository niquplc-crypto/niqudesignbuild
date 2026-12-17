# Vercel Blob content storage

The site is a static frontend in `public/` with Vercel Functions in `api/`. Vercel Blob stores public images and the editable projects and site-content JSON documents. Admin saves overwrite the corresponding JSON object, and the public API reads the latest saved data without a deployment.

## Vercel environment variables

- `ADMIN_PASSWORD` — a strong, unique admin password.
- `ADMIN_SESSION_SECRET` — a random secret of at least 32 characters.
- `BLOB_READ_WRITE_TOKEN` — a read/write token for the Blob store used by this project. A read-only or wrong-store token allows content to load but rejects admin saves.
- `NIQUDB_STORE_ID` — optional, if the Blob token needs to target a specific store.

Keep all tokens in Vercel environment variables or the ignored local `.env.local` file. Never commit token values or send them in chat.

The content API reads public site data from Blob and falls back to the checked-in JSON files before the first save. Admin write requests require a valid admin session. Projects and site settings are stored at `niqu/site-data/projects.json` and `niqu/site-data/site-content.json`. The Contact details editor includes an editable Google Maps location with a live map preview; the contact page uses the same location in an embedded map and Maps link.

If an admin save fails, the API returns the underlying Vercel Blob error (with token values redacted). For access-denied or store-not-found errors, replace `BLOB_READ_WRITE_TOKEN` with a read/write token for the correct store in Vercel and redeploy.

Login throttling is best-effort and in-memory per serverless instance. Keep the admin password strong and enable Vercel's deployment protection and account security features.

## Content files

- `public/content/projects.json` — fallback project register.
- `public/content/site-content.json` — fallback settings and staff profiles.
- `public/content/blob-media-manifest.json` — mapping from former local image paths to public Blob URLs.

Site images are stored in the `niqu/media-library/` prefix of the public Blob store. The local `public/media/` directory is not required for deployment.

## Local checks

Run `npm test` for session, login-throttling, and content API tests. Use `node --env-file=.env.local` when running local server functions that require environment variables.
