# RaggieSoft Studio Updates (`https://updates.raggiesoft.com`)

Welcome to **`https://updates.raggiesoft.com`** — RaggieSoft's read-only, reverse-chronological studio release journal curated from **Apartment 3B** by maternal cousins **Hallie Sutton** and **Jonah Holbrook** (both born **October 14, 2002**—Hallie at `6:18 AM` and Jonah at `2:52 PM`).

## Architecture & Security By Design

- **Zero-Dependency Node.js ESM Static Site Generator (`scripts/build.mjs`)**: Compiles individual timestamped Markdown dispatch files (`entries/YYYY/MM/*.md`) into standalone static HTML5 pages (`/`, `/about`, `/archive`, `/entry/<slug>`, `/404.html`), Atom XML (`/feed.xml`), JSON Feed 1.1 (`/feed.json`), `/api/latest.json`, `sitemap.xml`, `robots.txt`, and IndexNow verification inside `dist/` with **zero third-party npm packages**.
- **Collision-Free Cross-OS Dispatch Files**: Because each update lives in its own timestamped Markdown file (`entries/YYYY/MM/<timestamp>-<slug>.md`), concurrent sessions across macOS and Windows never collide on a shared changelog file, while `scripts/build.mjs` deterministically stamps sequence numbers (`Update #1` through `Update #N`) and displays the newest dispatch first.
- **Strictly Read-Only Broadcast (Zero User Commentary)**: Intentionally hosted at `updates.raggiesoft.com` with zero comment forms, login endpoints, or user-submitted content—eliminating comment moderation overhead and web input attack vectors.
- **Licenses**: Source code licensed under **MIT** (`LICENSE`); narrative characters, prose, and artwork licensed under **CC BY-SA 4.0**.

## Build & Local Preview

```bash
npm run build
npm run preview
```

> **Fictitious Persons & Entities Notice**: All narrative characters (including Hallie Sutton, Jonah Holbrook, Rebecca Winslow Sutton, and Diane Winslow Holbrook), fictional corporations (OmniCorp, Quantum Corporation, Engine Room Records, LLC, Prairie Coachworks, Sainte-Claire), fictional universities (CPI, VDU, The Forgers, The Crucible), transit agencies (BRT, CVTA), and story events referenced across RaggieSoft properties are works of fiction.
