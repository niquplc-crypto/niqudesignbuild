# NIQU Group — website draft

A lightweight static portfolio built from the supplied WordPress export and the added NIQU Group brand images.

## Preview locally

For a static-only visual preview, run:

```powershell
python -m http.server 4173 --directory public
```

Then open `http://localhost:4173`. This serves the public files only; admin login, API-backed content, and saving require the Vercel development server. After configuring the environment variables below, run `vercel dev` from the project folder and use the local URL it prints.

The public site is designed as six fixed-viewport views (Home, Selected Works, Services, Gallery, Team and Contact) with top navigation and no page scrolling. Selected work shows an overlapping, Pinterest-inspired gallery that rotates projects every five seconds; tapping a thumbnail animates it into full-screen details. Search, category filters, sorting and a manual shuffle control are available. Rotation pauses on hover or keyboard focus and follows reduced-motion preferences. The separate `/admin/` workspace scrolls normally and provides project, site-content and staff editors.

## Deploy to Vercel

Import this folder as a new Vercel project or run `vercel` from the project folder. The Vercel configuration publishes the `public` directory; no framework or build step is required.

## Source exports

The original WordPress exports are kept locally in the ignored `source/wordpress-exports/` directory. The extraction utility can recreate local source media for reference, but site images are served from Vercel Blob and local media files are not tracked or deployed.

The curated portfolio data is stored as JSON in `public/content/projects.json` and `public/content/site-content.json`. Image URLs point to public Vercel Blob objects; `public/content/blob-media-manifest.json` maps the former local paths to Blob URLs.

## Project register

The public portfolio and `/admin/` project register use the structured record definition in `public/content/project-schema.json`. It includes project/client identifiers, project type, address and location, site and gross/net floor areas, floor counts, cost estimate and ISO currency code, status and stage, dates, duration, description, scope, project team, procurement, sustainability, images and featured status. Existing WordPress entries leave unreported measurements and costs blank rather than inventing values.

The administrator can search across project details, filter by category, sort by name, client, floor area, estimate, status or update date, and add, edit or delete records. The project register displays every matching project without pagination. Cover uploads are optimized in the browser, and project records can be imported or exported as JSON backups.

Run `npm run optimize-images` with `BLOB_READ_WRITE_TOKEN` configured to resize stored JPEG assets to a maximum 1600px edge and convert them to WebP. The script updates the media manifest and checked-in content JSON; when `DATABASE_URL` is configured, it also updates live Neon content.

The site-content editor manages the home headline and intro, hero image, Gallery page copy and images, services, plus contact email, phone and address. The Google Maps location is fixed on the public Contact page and is not an admin setting. The Team editor manages profile names, expertise, optional email and profile photos, with add, edit and delete controls. Image uploads are optimized and saved to Vercel Blob. Site content and Team profiles can be imported/exported as a JSON backup.

## Content storage and admin setup

Projects and site content are JSON documents stored in Neon. Vercel Blob remains the image store only. The checked-in JSON files provide the initial fallback when a Neon document has not yet been created; admin saves write documents to Neon without a Git commit or redeploy.

### Connect Neon

1. Create a Neon project and database.
2. In the Neon SQL Editor, run the contents of [`database/schema.sql`](./database/schema.sql). This creates the `niqu_content_documents` table required by the APIs.
3. Copy the database connection string from Neon. Use the pooled connection string if Neon provides one.
4. Add `DATABASE_URL` to the ignored `.env.local` file for local development and to Vercel's **Production**, **Preview**, and **Development** environment variables.
5. Add the admin and image variables listed below. `BLOB_READ_WRITE_TOKEN` is used for image uploads only; it is not used for content reads or saves.
6. Restart `vercel dev` locally. In Vercel, redeploy after saving the environment variables.
7. Open `/admin/`, sign in, and save a project or a site-content section. Confirm that the save succeeds and the changes appear on the public site.

Set these variables in Vercel and locally where needed:

- `DATABASE_URL` — Neon connection string, required for admin content saves.
- `ADMIN_PASSWORD` and `ADMIN_SESSION_SECRET` — password-protected admin sessions.
- `BLOB_READ_WRITE_TOKEN` — server-side image uploads.
- `NIQUDB_STORE_ID` — optional Blob store ID for image operations.

Keep credentials in Vercel environment variables or the ignored local `.env.local` file. Never commit or share their values.

## Content notes

- The three supplied XML files include one complete export and two attachment-only exports; all three originals are preserved.
- The standalone project portfolio is based on the complete export. One empty/placeholder WordPress post is retained in the normalized source data but not shown as a project.
- Team roles, project information, contact details and location come from the supplied export. Confirm project statuses and details before publishing.
- The contact links point to the supplied email address and phone number; the current form is intentionally a direct email/phone contact rather than a submission backend.
