# NIQU Group — website draft

A lightweight static portfolio built from the supplied WordPress export and the added NIQU Group brand images.

## Preview locally

From the project folder, run:

```powershell
python -m http.server 4173 --directory public
```

Then open `http://localhost:4173`. The content manager is at `http://localhost:4173/admin/`.

The public site is designed as five fixed-viewport views (Home, Selected work, Studio, People and Contact) with top navigation and no page scrolling. Selected work shows an overlapping, Pinterest-inspired gallery that rotates projects every five seconds; tapping a thumbnail animates it into full-screen details. Search, category filters, sorting and a manual shuffle control are available. Rotation pauses on hover or keyboard focus and follows reduced-motion preferences. The separate `/admin/` workspace scrolls normally and provides project, site-content and staff editors.

## Deploy to Vercel

Import this folder as a new Vercel project or run `vercel` from the project folder. The Vercel configuration publishes the `public` directory; no framework or build step is required.

## Source exports

The original WordPress exports are kept locally in the ignored `source/wordpress-exports/` directory. The extraction utility can recreate local source media for reference, but site images are served from Vercel Blob and local media files are not tracked or deployed.

The curated portfolio data is stored as JSON in `public/content/projects.json` and `public/content/site-content.json`. Image URLs point to public Vercel Blob objects; `public/content/blob-media-manifest.json` maps the former local paths to Blob URLs.

## Project register

The public portfolio and `/admin/` project register use the structured record definition in `public/content/project-schema.json`. It includes project/client identifiers, project type, address and location, site and gross/net floor areas, floor counts, cost estimate and ISO currency code, status and stage, dates, duration, description, scope, project team, procurement, sustainability, images and featured status. Existing WordPress entries leave unreported measurements and costs blank rather than inventing values.

The administrator can search across project details, filter by category, sort by name, client, floor area, estimate, status or update date, and add, edit or delete records. The project register displays every matching project without pagination. Cover uploads are optimized in the browser, and project records can be imported or exported as JSON backups.

Run `npm run optimize-images` with `BLOB_READ_WRITE_TOKEN` configured to resize stored JPEG assets to a maximum 1600px edge and convert them to WebP. The script updates the media manifest, checked-in content JSON, and live Blob JSON content when available.

The site-content editor manages the home headline and intro, hero image, studio headline, description and values, plus contact email, phone and address. The staff editor manages profile names, professional expertise, optional email and profile photos, with add, edit and delete controls. Image uploads are optimized and saved to Vercel Blob. Site content and staff can be imported/exported as a JSON backup.

## Content storage and admin setup

Projects and site content are JSON documents stored in Vercel Blob. The checked-in JSON files provide the initial fallback; authenticated admin saves update Blob directly and are available immediately, without a GitHub commit or redeploy.

Configure these Vercel environment variables:

- `ADMIN_PASSWORD` and `ADMIN_SESSION_SECRET` for password-protected admin sessions.
- `BLOB_READ_WRITE_TOKEN` for server-side Blob uploads and content storage.
- `NIQUDB_STORE_ID` optionally identifies the Blob store.

Keep tokens in Vercel environment variables or the ignored local `.env.local` file. Never commit or share token values.

## Content notes

- The three supplied XML files include one complete export and two attachment-only exports; all three originals are preserved.
- The standalone project portfolio is based on the complete export. One empty/placeholder WordPress post is retained in the normalized source data but not shown as a project.
- Team roles, project information, contact details and location come from the supplied export. Confirm project statuses and details before publishing.
- The contact links point to the supplied email address and phone number; the current form is intentionally a direct email/phone contact rather than a submission backend.
