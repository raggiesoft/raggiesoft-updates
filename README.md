# RaggieSoft Studio Updates (`https://updates.raggiesoft.com`)

Welcome to **`https://updates.raggiesoft.com`** — RaggieSoft's read-only, reverse-chronological studio release journal curated from **Cloudbrook Hollow, Vaeloria** by maternal first cousins **Hallie Sutton** and **Jonah Holbrook** (both born **October 14, 2002**—Hallie at `6:18 AM` and Jonah at `2:52 PM`), the original Creators and Keepers of Vaeloria.

## Architecture, WCAG 2.1 AA, & Security By Design

- **Zero-Dependency Node.js ESM Static Site Generator (`scripts/build.mjs`)**: Compiles individual timestamped Markdown dispatch files (`entries/YYYY/MM/*.md`) into standalone static HTML5 pages (`/` capped at 10 newest dispatches, `/page/2`+ paginated stream pages, `/about`, `/archive`, `/entry/<slug>`, `/404.html`), Atom XML (`/feed.xml`), JSON Feed 1.1 (`/feed.json`), `/api/latest.json`, `/api/search-index.json` (on-demand cross-page search & area filtering), `sitemap.xml`, `robots.txt`, and IndexNow verification inside `dist/` with **zero third-party npm packages**.
- **Per-Page & Per-Post `1200×630` OpenGraph Cards (`scripts/generate-og-cards.py`)**: Automatically renders high-contrast `1200×630` JPEG OpenGraph & Twitter Card previews (`raggiesoft-assets/raggiesoft-updates/images/og/*.jpg`) for `/`, `/about`, `/archive`, and every individual `/entry/<slug>` Dispatch—framing each Dispatch's own primary artwork when provided!
- **Optional Dispatch Artwork Plates & Lightbox Gallery (`images:` Frontmatter & Inline Markdown)**: Dispatches that include `images:` (`url`, `alt`, optional `caption` and `href`) or standalone Markdown `![alt](url "caption")` lines render responsive single-plate showcases or multi-plate galleries with exact build-time `width`/`height` dimensions, accessible `<dialog>` full-resolution zoom (`ArrowLeft`/`ArrowRight` stepping), archive thumbnails, and Atom/JSON Feed `<figure>` syndication—while text-only dispatches stay crisp and uncluttered.
- **Hallie & Jonah Voice & Hot-Chocolate Guardrails**: `scripts/build.mjs` enforces consumer-friendly prose, zero AI-sparkle glyphs, zero coffee references (strictly hot chocolate!), and Hallie & Jonah's warm first-person Cloudbrook Hollow cousin voice across every entry.
- **Strictly Read-Only Broadcast (Zero User Commentary)**: Intentionally hosted at `updates.raggiesoft.com` with zero comment forms, login endpoints, or user-submitted content (`POST`/`PUT`/`DELETE` rejected with `HTTP 405`).
- **Licenses**: Source code licensed under **MIT** (`LICENSE`); narrative characters, prose, and artwork licensed under **CC BY-SA 4.0**.

## Build & Local Preview

```bash
npm run build
npm run preview
```

> **Fictitious Persons & Entities Notice**: All narrative characters (including Hallie Sutton, Jonah Holbrook, Rebecca Winslow Sutton, and Diane Winslow Holbrook), realms (Vaeloria, Cloudbrook Hollow), corporations (OmniCorp, Quantum Corporation, Engine Room Records, LLC, Prairie Coachworks, Sainte-Claire), universities (CPI, VDU, The Forgers, The Crucible), transit agencies (BRT, CVTA), and story events referenced across RaggieSoft properties are works of fiction.
