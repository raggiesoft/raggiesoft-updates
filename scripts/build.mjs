#!/usr/bin/env node
/**
 * @license MIT
 * ============================================================================
 * READ-ALONG TEACHING OVERVIEW: scripts/build.mjs
 * Property: https://updates.raggiesoft.com (RaggieSoft Studio Updates)
 * ============================================================================
 * WHAT THIS FILE IS:
 *   The complete zero-dependency Node.js ES Module static site generator (SSG)
 *   for `https://updates.raggiesoft.com` — the read-only, reverse-chronological
 *   studio release ledger curated from a cozy small one-bedroom village flat
 *   in Cloudbrook Hollow, Vaeloria by maternal cousins Hallie Sutton and Jonah
 *   Holbrook (the original Creators and Keepers of Vaeloria!).
 *
 * WHY WE BUILT IT WITH ZERO THIRD-PARTY NPM PACKAGES:
 *   1. OpSec & Zero Supply-Chain Surface: By relying exclusively on Node.js
 *      built-in standard-library modules (`node:child_process`, `node:crypto`,
 *      `node:fs`, `node:http`, `node:path`, `node:url`), `raggiesoft-updates`
 *      downloads zero external npm packages, exposes zero form/comment handlers,
 *      and compiles in milliseconds!
 *   2. Per-Page & Per-Post 1200x630 OpenGraph Cards (`generate-og-cards.py`):
 *      Automatically stamps `1200x630` JPEG OpenGraph cards (`og-home.jpg`,
 *      `og-about.jpg`, `og-archive.jpg`, and `og-entry-<slug>.jpg`) into
 *      `raggiesoft-assets/raggiesoft-updates/images/og/` whenever Python Pillow
 *      (`PIL`) is present on the build workstation.
 *   3. Automatic Voice & Consumer Language Guardrails:
 *      Enforces Hallie & Jonah's warm first-person Cloudbrook Hollow voice,
 *      blocks coffee/espresso mentions (they strictly drink hot chocolate!),
 *      and blocks technical developer jargon & AI-shorthand sparkle glyphs.
 * ============================================================================
 */

import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// ----------------------------------------------------------------------------
// 1. RESOLVE WORKSPACE PATHS & CONSTANTS
// ----------------------------------------------------------------------------
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '..');
const entriesRoot = path.join(projectRoot, 'entries');
const srcRoot = path.join(projectRoot, 'src');
const distRoot = path.join(projectRoot, 'dist');
const ogScriptPath = path.join(__dirname, 'generate-og-cards.py');

// Locate `raggiesoft-assets/` and `raggiesoft-assets/raggiesoft-updates/images/` relative to `subdomains/updates/`.
const assetsRoot = path.resolve(projectRoot, '../../../raggiesoft-assets');
const assetsImagesDir = path.join(assetsRoot, 'raggiesoft-updates/images');
const assetsOgDir = path.join(assetsImagesDir, 'og');

const SITE_ORIGIN = 'https://updates.raggiesoft.com';
const CDN_ORIGIN = 'https://assets.raggiesoft.com';
const INDEXNOW_KEY = '726167676965736f6674696e6465786e';
const NETWORK_ASSET_VERSION = '20261214c';
const GA_MEASUREMENT_ID = 'G-P9RG9JVYB6';

const HERO_DESK_IMAGE = `${CDN_ORIGIN}/raggiesoft-updates/images/hallie-jonah-dispatch-desk.jpg`;
const QUILT_BEDROOM_IMAGE = `${CDN_ORIGIN}/raggiesoft-updates/images/hallie-jonah-apartment-quilt.jpg`;
const OG_FALLBACK_IMAGE = `${CDN_ORIGIN}/raggiesoft-updates/images/og-updates.jpg`;
const LEDGER_EMBLEM_SVG = `${CDN_ORIGIN}/raggiesoft-updates/images/dispatch-ledger-emblem.svg`;

// Cap `/` and `/page/2`, `/page/3`, ... at 10 dispatches per page (~70 KB HTML)
// so home-page DOM weight and image requests stay fast forever as the ledger grows!
const DISPATCHES_PER_PAGE = 10;

const CANONICAL_AREAS = [
  'Websites',
  'Books & Crossroads',
  'Music & Engine Room',
  'Backstage',
  'Desktop Apps'
];

// ----------------------------------------------------------------------------
// 2. CONSUMER PROSE, ZERO-SPARKLE, HOT-CHOCOLATE, & COUSIN VOICE GATES
// ----------------------------------------------------------------------------
const BANNED_CONSUMER_JARGON_REGEX =
  /\b(?:AMD64|ARM64|x86_64|Inno\s+Setup|WebVTT|HUMAN_VERIFIED|Named\s+Pipes|Zero-Database|Flat-File|WCAG|Section\s+508|localStorage|prefers-color-scheme|Choose\s+Your\s+Own\s+Adventure|CYOA)\b|\.vtt\b|\x60[^\x60]+\x60/i;

const BANNED_SPARKLE_REGEX =
  /(?:\bph-(?:sparkles?|magic-wand)\b|\bfa-(?:[a-z0-9-]+-)?sparkles?\b|\bfa-stars\b|\bbi-stars\b|\blucide-sparkles?\b|\u2728)/u;

// Hallie & Jonah NEVER drink coffee—their hot beverage of choice is strictly hot chocolate!
const BANNED_COFFEE_REGEX = /\b(?:coffee|espresso|latte|cappuccino|americano)\b/i;

// Ensures every Dispatch reads in Hallie & Jonah's warm Vaeloria cousin voice rather than dry corporate bullets!
const REQUIRED_COUSIN_VOICE_REGEX =
  /\b(?:Hallie|Jonah|Vaeloria|Cloudbrook|hot\s+chocolate|cocoa|twin\s+moons|cousin|cousins|quilt|ledger)\b/i;

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeXml(value) {
  return escapeHtml(value);
}

function clampMetaText(raw, maxLen) {
  let clean = String(raw ?? '').replace(/\s+/g, ' ').trim();
  if (escapeHtml(clean).length <= maxLen) {
    return clean;
  }
  let target = maxLen - 1;
  while (target > 10) {
    const sliced = clean.slice(0, target);
    const lastSpace = sliced.lastIndexOf(' ');
    const base = lastSpace > Math.floor(target * 0.55) ? sliced.slice(0, lastSpace) : sliced;
    const candidate = `${base.replace(/[.,;:—–-\s]+$/, '')}…`;
    if (escapeHtml(candidate).length <= maxLen) {
      return candidate;
    }
    target -= 3;
  }
  return clean.slice(0, maxLen - 1) + '…';
}

function formatEasternTimestamp(isoString) {
  const date = new Date(isoString);
  const fullFormatter = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZoneName: 'short'
  });
  const compactFormatter = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZoneName: 'short'
  });
  const dateOnlyFormatter = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  });

  const parts = dateOnlyFormatter.formatToParts(date);
  const y = parts.find((p) => p.type === 'year')?.value || '2026';
  const m = parts.find((p) => p.type === 'month')?.value || '01';
  const d = parts.find((p) => p.type === 'day')?.value || '01';

  return {
    fullLabel: fullFormatter.format(date).replace(' at ', ' · '),
    compactLabel: compactFormatter.format(date).replace(' at ', ' · '),
    isoDateOnly: `${y}-${m}-${d}`,
    utcIso: date.toISOString()
  };
}

// ----------------------------------------------------------------------------
// 3. RECURSIVE MARKDOWN ENTRY DISCOVERY, IMAGE INSPECTOR & FRONTMATTER PARSER
// ----------------------------------------------------------------------------
/**
 * Reads exact pixel dimensions (`{ width, height }`) directly from local PNG,
 * JPEG, WebP, or SVG headers inside `raggiesoft-assets/` using pure Node.js
 * `Buffer` byte offsets (zero third-party image libraries needed!).
 *
 * WHY THIS MATTERS (100-LEVEL CORE WEB VITALS):
 *   Providing explicit `width="..."` and `height="..."` attributes on `<img>`
 *   lets the browser reserve the exact aspect-ratio box BEFORE the image bytes
 *   finish downloading over the network—eliminating layout jumps (`CLS = 0`)
 *   and letting us frame `2:3` portrait book covers differently from `16:9`
 *   widescreen chapter illustrations or application screenshots!
 */
function readImageDimensions(localFilePath) {
  if (!localFilePath || !fs.existsSync(localFilePath)) {
    return null;
  }
  const ext = path.extname(localFilePath).toLowerCase();
  try {
    const buf = fs.readFileSync(localFilePath);

    // 1. PNG: Signature (8 bytes) + `IHDR` chunk length/type (8 bytes) + big-endian width (4B) & height (4B).
    if (
      buf.length >= 24 &&
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47
    ) {
      return {
        width: buf.readUInt32BE(16),
        height: buf.readUInt32BE(20)
      };
    }

    // 2. JPEG: Walk marker segments (`0xFF <marker> <lenHigh> <lenLow>`) until a Start-Of-Frame (`SOFn`) marker.
    if (buf.length >= 4 && buf[0] === 0xff && buf[1] === 0xd8) {
      let offset = 2;
      while (offset + 9 < buf.length) {
        if (buf[offset] !== 0xff) {
          offset++;
          continue;
        }
        let marker = buf[offset + 1];
        while (marker === 0xff && offset + 2 < buf.length) {
          offset++;
          marker = buf[offset + 1];
        }
        // Standalone markers without a length payload (`SOI`, `EOI`, `TEM`, `RST0..RST7`)
        if (marker === 0xd8 || marker === 0xd9 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
          offset += 2;
          continue;
        }
        if (offset + 4 >= buf.length) break;
        const segLen = buf.readUInt16BE(offset + 2);
        if (segLen < 2) break;

        const isSofMarker =
          (marker >= 0xc0 && marker <= 0xc3) ||
          (marker >= 0xc5 && marker <= 0xc7) ||
          (marker >= 0xc9 && marker <= 0xcb) ||
          (marker >= 0xcd && marker <= 0xcf);
        if (isSofMarker && offset + 9 <= buf.length) {
          return {
            height: buf.readUInt16BE(offset + 5),
            width: buf.readUInt16BE(offset + 7)
          };
        }
        offset += 2 + segLen;
      }
    }

    // 3. WebP (`RIFF....WEBP` container supporting `VP8 `, `VP8L`, and `VP8X` headers).
    if (
      buf.length >= 30 &&
      buf.toString('ascii', 0, 4) === 'RIFF' &&
      buf.toString('ascii', 8, 12) === 'WEBP'
    ) {
      const chunkType = buf.toString('ascii', 12, 16);
      if (chunkType === 'VP8X' && buf.length >= 30) {
        return {
          width: 1 + buf.readUIntLE(24, 3),
          height: 1 + buf.readUIntLE(27, 3)
        };
      }
      if (chunkType === 'VP8 ' && buf.length >= 30) {
        return {
          width: buf.readUInt16LE(26) & 0x3fff,
          height: buf.readUInt16LE(28) & 0x3fff
        };
      }
      if (chunkType === 'VP8L' && buf.length >= 25) {
        const bits = buf.readUInt32LE(21);
        return {
          width: (bits & 0x3fff) + 1,
          height: ((bits >> 14) & 0x3fff) + 1
        };
      }
    }

    // 4. SVG: Inspect `viewBox="minX minY width height"` or numeric `width`/`height` attributes.
    if (ext === '.svg') {
      const svgText = buf.toString('utf8');
      const vbMatch = svgText.match(/viewBox=["']\s*[-\d.]+\s+[-\d.]+\s+([\d.]+)\s+([\d.]+)\s*["']/i);
      if (vbMatch) {
        return {
          width: Math.round(Number(vbMatch[1])) || 800,
          height: Math.round(Number(vbMatch[2])) || 600
        };
      }
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Normalizes a dispatch image item (`string` URL or `{ url, alt, caption, href }`),
 * enforces the immutable September 11, 2001 zero-images guardrail, verifies that
 * any `https://assets.raggiesoft.com/...` image exists on disk when `raggiesoft-assets`
 * is present locally, and measures its pixel dimensions and orientation.
 */
function normalizeDispatchImage(rawItem, fallbackAlt, entryIsoTimestamp, filePath) {
  const itemObj =
    typeof rawItem === 'string'
      ? { url: rawItem }
      : rawItem && typeof rawItem === 'object'
        ? rawItem
        : null;
  if (!itemObj || !itemObj.url) {
    return null;
  }

  let url = String(itemObj.url).trim();
  // Automatically upgrade workspace-relative `raggiesoft-assets/...` paths to our public CDN origin.
  if (url.startsWith('raggiesoft-assets/')) {
    url = `${CDN_ORIGIN}/${url.slice('raggiesoft-assets/'.length)}`;
  } else if (url.startsWith('/raggiesoft-assets/')) {
    url = `${CDN_ORIGIN}/${url.slice('/raggiesoft-assets/'.length)}`;
  }

  if (!/^https?:\/\//i.test(url) && !url.startsWith('/')) {
    throw new Error(
      `Invalid image URL "${url}" in ${path.basename(filePath)} — expected https://... or root-relative /... path.`
    );
  }

  // Enforce the workspace-wide Immutable 2001-09-11 Zero-Images Fatal Rule.
  const sept11Check = `${entryIsoTimestamp} ${url} ${itemObj.alt || ''} ${itemObj.caption || ''}`;
  if (/2001-09-11|20010911|september\s+11,?\s+2001/i.test(sept11Check)) {
    throw new Error(
      `FATAL [2001-09-11 Zero-Images Rule]: Images are strictly prohibited on September 11, 2001 content (${path.basename(filePath)}).`
    );
  }

  const caption = String(itemObj.caption || '').trim();
  const alt = String(itemObj.alt || caption || fallbackAlt || 'RaggieSoft Studio dispatch artwork').trim();
  const href = itemObj.href ? String(itemObj.href).trim() : '';

  let localPath = '';
  let width = Number(itemObj.width) || 0;
  let height = Number(itemObj.height) || 0;

  if (url.startsWith(`${CDN_ORIGIN}/`) && fs.existsSync(assetsRoot)) {
    const relAsset = decodeURIComponent(url.slice(`${CDN_ORIGIN}/`.length).split('?')[0]);
    const candidateLocal = path.join(assetsRoot, relAsset);
    if (!fs.existsSync(candidateLocal)) {
      throw new Error(
        `Missing CDN image on disk for ${path.basename(filePath)}: "${url}" (expected at ${candidateLocal}).`
      );
    }
    localPath = candidateLocal;
    if (!width || !height) {
      const dims = readImageDimensions(candidateLocal);
      if (dims) {
        width = dims.width;
        height = dims.height;
      }
    }
  }

  let orientation = 'landscape';
  if (width > 0 && height > 0) {
    if (height > width * 1.05) {
      orientation = 'portrait';
    } else if (Math.abs(width - height) <= Math.max(width, height) * 0.08) {
      orientation = 'square';
    }
  }

  return {
    url,
    alt,
    caption,
    href,
    localPath,
    width: width || 1280,
    height: height || 720,
    orientation
  };
}

function collectMarkdownFiles(dir) {
  if (!fs.existsSync(dir)) {
    return [];
  }
  const found = [];
  for (const dirent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (dirent.name.startsWith('.')) continue;
    const full = path.join(dir, dirent.name);
    if (dirent.isDirectory()) {
      found.push(...collectMarkdownFiles(full));
    } else if (dirent.isFile() && dirent.name.toLowerCase().endsWith('.md')) {
      found.push(full);
    }
  }
  return found.sort();
}

function unquoteYaml(val) {
  const trimmed = String(val ?? '').trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).replace(/\\"/g, '"');
  }
  return trimmed;
}

function parseEntryMarkdown(filePath) {
  const raw = fs.readFileSync(filePath, 'utf8').replace(/\r\n/g, '\n');
  const fmMatch = raw.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!fmMatch) {
    throw new Error(`Entry missing YAML frontmatter (--- ... ---): ${filePath}`);
  }

  const yamlLines = fmMatch[1].split('\n');
  const bodyMarkdown = fmMatch[2].trim();

  const meta = {
    timestamp: '',
    slug: '',
    title: '',
    summary: '',
    byline: 'Hallie Sutton & Jonah Holbrook',
    image: '',
    image_alt: '',
    image_caption: '',
    image_href: '',
    areas: [],
    links: [],
    images: []
  };

  let currentListKey = null;
  let pendingLink = null;
  let pendingImage = null;

  function flushPendingItems() {
    if (pendingLink && pendingLink.label && pendingLink.url) {
      meta.links.push(pendingLink);
    }
    pendingLink = null;
    if (pendingImage && pendingImage.url) {
      meta.images.push(pendingImage);
    }
    pendingImage = null;
  }

  for (const line of yamlLines) {
    if (!line.trim() || line.trim().startsWith('#')) continue;

    const topMatch = line.match(/^([a-zA-Z0-9_]+):\s*(.*)$/);
    if (topMatch) {
      flushPendingItems();
      const key = topMatch[1];
      const rest = topMatch[2].trim();

      if (key === 'areas' && !rest) {
        currentListKey = 'areas';
        continue;
      }
      if (key === 'links' && !rest) {
        currentListKey = 'links';
        continue;
      }
      if (key === 'images' && !rest) {
        currentListKey = 'images';
        continue;
      }
      if (key === 'areas' && rest.startsWith('[') && rest.endsWith(']')) {
        meta.areas = rest
          .slice(1, -1)
          .split(',')
          .map((s) => unquoteYaml(s))
          .filter(Boolean);
        currentListKey = null;
        continue;
      }

      currentListKey = null;
      meta[key] = unquoteYaml(rest);
      continue;
    }

    if (currentListKey === 'areas') {
      const itemMatch = line.match(/^\s*-\s+(.+)$/);
      if (itemMatch) {
        meta.areas.push(unquoteYaml(itemMatch[1]));
      }
    } else if (currentListKey === 'links') {
      const linkStart = line.match(/^\s*-\s+([a-zA-Z0-9_]+):\s*(.+)$/);
      if (linkStart) {
        if (pendingLink && pendingLink.label && pendingLink.url) {
          meta.links.push(pendingLink);
        }
        pendingLink = { [linkStart[1]]: unquoteYaml(linkStart[2]) };
        continue;
      }
      const linkProp = line.match(/^\s+([a-zA-Z0-9_]+):\s*(.+)$/);
      if (linkProp && pendingLink) {
        pendingLink[linkProp[1]] = unquoteYaml(linkProp[2]);
      }
    } else if (currentListKey === 'images') {
      const imgObjStart = line.match(/^\s*-\s+([a-zA-Z0-9_]+):\s*(.+)$/);
      if (imgObjStart) {
        if (pendingImage && pendingImage.url) {
          meta.images.push(pendingImage);
        }
        pendingImage = { [imgObjStart[1]]: unquoteYaml(imgObjStart[2]) };
        continue;
      }
      const imgScalar = line.match(/^\s*-\s+(.+)$/);
      if (imgScalar && !imgObjStart) {
        if (pendingImage && pendingImage.url) {
          meta.images.push(pendingImage);
          pendingImage = null;
        }
        meta.images.push({ url: unquoteYaml(imgScalar[1]) });
        continue;
      }
      const imgProp = line.match(/^\s+([a-zA-Z0-9_]+):\s*(.+)$/);
      if (imgProp && pendingImage) {
        pendingImage[imgProp[1]] = unquoteYaml(imgProp[2]);
      }
    }
  }

  flushPendingItems();

  // Support singular `image:` frontmatter shorthand alongside `images:` arrays.
  if (meta.image) {
    meta.images.unshift({
      url: meta.image,
      alt: meta.image_alt || '',
      caption: meta.image_caption || '',
      href: meta.image_href || ''
    });
  }

  if (!meta.slug) {
    meta.slug = path
      .basename(filePath, '.md')
      .toLowerCase()
      .replace(/^\d{4}-\d{2}-\d{2}t\d{2}-\d{2}-\d{2}[+-]\d{4}-/, '')
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }

  const epochMs = Date.parse(meta.timestamp);
  if (Number.isNaN(epochMs)) {
    throw new Error(`Invalid ISO-8601 timestamp "${meta.timestamp}" in ${filePath}`);
  }
  if (!meta.title) {
    throw new Error(`Missing title in ${filePath}`);
  }
  if (meta.areas.length === 0) {
    meta.areas = ['Websites'];
  }

  const normalizedImages = meta.images
    .map((img) => normalizeDispatchImage(img, meta.title, meta.timestamp, filePath))
    .filter(Boolean);

  // Strip raw `(https://...)` URL targets before consumer-prose scanning so file paths
  // never trigger false positives, while checking 100% of titles, summaries, prose, alt text, and captions!
  const proseWithoutRawUrls = bodyMarkdown.replace(
    /(!?\[[^\]]*\])\((?:https?:\/\/[^\s)"]+|\/[^\s)"]*)(?:\s+"([^"]*)")?\)/g,
    (_, bracketPart, titleCaption) => `${bracketPart} ${titleCaption || ''}`
  );
  const imageTextBlob = normalizedImages.map((img) => `${img.alt}\n${img.caption}`).join('\n');
  const combinedText = `${meta.title}\n${meta.summary}\n${proseWithoutRawUrls}\n${imageTextBlob}`;
  const jargonHit = combinedText.match(BANNED_CONSUMER_JARGON_REGEX);
  if (jargonHit) {
    throw new Error(
      `Consumer UI language gate failed in ${path.basename(filePath)}: found technical jargon or inline code "${jargonHit[0]}". Rewrite in warm everyday reader language!`
    );
  }
  const sparkleHit = combinedText.match(BANNED_SPARKLE_REGEX);
  if (sparkleHit) {
    throw new Error(
      `Zero-Sparkle gate failed in ${path.basename(filePath)}: found banned glyph "${sparkleHit[0]}".`
    );
  }
  const coffeeHit = combinedText.match(BANNED_COFFEE_REGEX);
  if (coffeeHit) {
    throw new Error(
      `Hot-Chocolate canon gate failed in ${path.basename(filePath)}: found "${coffeeHit[0]}". Hallie & Jonah do NOT drink coffee—their hot beverage is always hot chocolate!`
    );
  }
  if (!REQUIRED_COUSIN_VOICE_REGEX.test(bodyMarkdown)) {
    throw new Error(
      `Hallie & Jonah Voice gate failed in ${path.basename(filePath)}: write this Dispatch in Hallie Sutton & Jonah Holbrook's warm first-person cousin voice from Cloudbrook Hollow in Vaeloria (not dry impersonal patch notes)!`
    );
  }

  return {
    filePath,
    epochMs,
    ...meta,
    images: normalizedImages,
    ...formatEasternTimestamp(meta.timestamp),
    bodyMarkdown,
    bodyHtml: renderMarkdownToHtml(bodyMarkdown, meta.title, meta.timestamp, filePath, meta.slug)
  };
}

// ----------------------------------------------------------------------------
// 4. SAFE INLINE & BLOCK MARKDOWN-TO-HTML RENDERER (WITH INLINE PLATES)
// ----------------------------------------------------------------------------
function renderInlineMarkdown(text) {
  let safe = escapeHtml(text);
  // Render inline Markdown images `![alt](url)` BEFORE `[label](url)` links so `!` never leaks!
  safe = safe.replace(
    /!\[([^\]]*)\]\((https?:\/\/[^\s)]+|\/[^\s)]*)\)/g,
    (_, alt, src) => `<img class="dispatch-inline-img" src="${src}" alt="${alt}" loading="lazy" decoding="async" />`
  );
  safe = safe.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+|\/[^\s)]*)\)/g, (_, label, href) => {
    return `<a href="${href}">${label}</a>`;
  });
  safe = safe.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  safe = safe.replace(/\*([^*]+)\*/g, '<em>$1</em>');
  return safe;
}

function renderMarkdownToHtml(
  markdown,
  fallbackAlt = '',
  entryIsoTimestamp = '',
  filePath = '',
  entrySlug = 'inline'
) {
  const lines = markdown.split('\n');
  const blocks = [];
  let paragraphBuf = [];
  let listBuf = [];
  let quoteBuf = [];
  let inlineImgIndex = 0;

  function flushParagraph() {
    if (paragraphBuf.length > 0) {
      blocks.push(`<p>${renderInlineMarkdown(paragraphBuf.join(' '))}</p>`);
      paragraphBuf = [];
    }
  }

  function flushList() {
    if (listBuf.length > 0) {
      const items = listBuf.map((li) => `<li>${renderInlineMarkdown(li)}</li>`).join('');
      blocks.push(`<ul>${items}</ul>`);
      listBuf = [];
    }
  }

  function flushQuote() {
    if (quoteBuf.length > 0) {
      blocks.push(`<blockquote><p>${renderInlineMarkdown(quoteBuf.join(' '))}</p></blockquote>`);
      quoteBuf = [];
    }
  }

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      flushParagraph();
      flushList();
      flushQuote();
      continue;
    }

    // Standalone Markdown image block: `![Accessible alt text](https://... "Optional visible caption")`
    const blockImgMatch = line.match(
      /^!\[([^\]]*)\]\((https?:\/\/[^\s)"]+|\/[^\s)"]*)(?:\s+"([^"]*)")?\)$/
    );
    if (blockImgMatch) {
      flushParagraph();
      flushList();
      flushQuote();
      const imgInfo = normalizeDispatchImage(
        {
          url: blockImgMatch[2],
          alt: blockImgMatch[1],
          caption: blockImgMatch[3] || ''
        },
        fallbackAlt,
        entryIsoTimestamp,
        filePath
      );
      if (imgInfo) {
        const captionHtml = imgInfo.caption
          ? `<figcaption class="dispatch-figcaption">${renderInlineMarkdown(imgInfo.caption)}</figcaption>`
          : '';
        blocks.push(
          `<figure class="dispatch-figure dispatch-inline-figure dispatch-figure--${imgInfo.orientation}">
            <button
              type="button"
              class="dispatch-lightbox-trigger"
              data-lightbox-open
              data-lightbox-group="inline-${escapeHtml(entrySlug)}"
              data-lightbox-index="${inlineImgIndex++}"
              data-lightbox-src="${escapeHtml(imgInfo.url)}"
              data-lightbox-alt="${escapeHtml(imgInfo.alt)}"
              data-lightbox-caption="${escapeHtml(imgInfo.caption || imgInfo.alt)}"
              data-lightbox-width="${imgInfo.width}"
              data-lightbox-height="${imgInfo.height}"
              aria-label="Enlarge illustration: ${escapeHtml(clampMetaText(imgInfo.caption || imgInfo.alt, 90))}"
            >
              <img
                src="${escapeHtml(imgInfo.url)}"
                width="${imgInfo.width}"
                height="${imgInfo.height}"
                alt="${escapeHtml(imgInfo.alt)}"
                loading="lazy"
                decoding="async"
              />
              <span class="dispatch-zoom-pill" aria-hidden="true">Expand Plate</span>
            </button>
            ${captionHtml}
          </figure>`
        );
      }
      continue;
    }

    const bulletMatch = line.match(/^[-*]\s+(.+)$/);
    if (bulletMatch) {
      flushParagraph();
      flushQuote();
      listBuf.push(bulletMatch[1]);
      continue;
    }

    const quoteMatch = line.match(/^>\s*(.+)$/);
    if (quoteMatch) {
      flushParagraph();
      flushList();
      quoteBuf.push(quoteMatch[1]);
      continue;
    }

    flushList();
    flushQuote();
    paragraphBuf.push(line);
  }

  flushParagraph();
  flushList();
  flushQuote();

  return blocks.join('\n');
}

// ----------------------------------------------------------------------------
// 5. AUTOMATIC 1200x630 OPENGRAPH CARD GENERATOR BRIDGE
// ----------------------------------------------------------------------------
/**
 * Invokes `scripts/generate-og-cards.py` when Python + Pillow (`PIL`) is available
 * on the build machine, returning `true` if `raggiesoft-assets/raggiesoft-updates/images/og/*.jpg`
 * cards exist on disk, or `false` to fall back gracefully to `og-updates.jpg`.
 */
function ensureOpenGraphCards(cardsManifest) {
  if (!fs.existsSync(assetsImagesDir) || !fs.existsSync(ogScriptPath)) {
    return false;
  }

  const pyCandidates = ['/opt/homebrew/bin/python3', 'python3', 'py'];
  for (const pyBin of pyCandidates) {
    const pyArgs = pyBin === 'py' ? ['-3', ogScriptPath] : [ogScriptPath];
    const res = spawnSync(pyBin, pyArgs, {
      input: JSON.stringify({
        imagesDir: assetsImagesDir,
        ogDir: assetsOgDir,
        cards: cardsManifest
      }),
      encoding: 'utf8'
    });
    if (res.status === 0) {
      if (res.stdout && res.stdout.trim()) {
        console.log(res.stdout.trim());
      }
      return true;
    }
  }

  return fs.existsSync(path.join(assetsOgDir, 'og-home.jpg'));
}

function resolveOgUrl(fileSlug, hasCustomOgCards) {
  if (hasCustomOgCards && fs.existsSync(path.join(assetsOgDir, `${fileSlug}.jpg`))) {
    return `${CDN_ORIGIN}/raggiesoft-updates/images/og/${fileSlug}.jpg`;
  }
  return OG_FALLBACK_IMAGE;
}

// ----------------------------------------------------------------------------
// 6. SHARED DOCUMENT SHELL (WCAG 2.1 AA + COMPLETE OG TAGS + NETWORK BAR)
// ----------------------------------------------------------------------------
function renderDocumentShell({
  pageTitle,
  metaDescription,
  canonicalPath,
  prevPath = '',
  nextPath = '',
  ogType = 'website',
  ogImage = OG_FALLBACK_IMAGE,
  ogImageAlt = 'RaggieSoft Studio Updates social preview card featuring maternal cousins Hallie Sutton and Jonah Holbrook in Cloudbrook Hollow, Vaeloria.',
  robots = 'index, follow',
  activeNav = '/',
  jsonLdObject,
  cssHref,
  jsHref,
  mainHtml
}) {
  const safeTitle = clampMetaText(pageTitle, 60);
  const safeDesc = clampMetaText(metaDescription, 155);
  const canonicalUrl = `${SITE_ORIGIN}${canonicalPath}`;
  const prevLinkHtml = prevPath
    ? `\n  <link rel="prev" href="${escapeHtml(`${SITE_ORIGIN}${prevPath}`)}" />`
    : '';
  const nextLinkHtml = nextPath
    ? `\n  <link rel="next" href="${escapeHtml(`${SITE_ORIGIN}${nextPath}`)}" />`
    : '';
  const jsonLdHtml = jsonLdObject
    ? `<script type="application/ld+json">${JSON.stringify(jsonLdObject)}</script>`
    : '';

  const navItems = [
    { href: '/', label: 'Latest Dispatches' },
    { href: '/archive', label: 'Full Ledger' },
    { href: '/about', label: 'Hallie & Jonah (Vaeloria)' },
    { href: '/feed.xml', label: 'Feed' }
  ];

  const navLinksHtml = navItems
    .map((item) => {
      const currentAttr = activeNav === item.href ? ' aria-current="page"' : '';
      return `<li><a class="nav-pill" href="${item.href}"${currentAttr}>${escapeHtml(item.label)}</a></li>`;
    })
    .join('');

  return `<!DOCTYPE html>
<html lang="en" data-lamp-mode="auto">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(safeTitle)}</title>
  <meta name="description" content="${escapeHtml(safeDesc)}" />
  <meta name="robots" content="${escapeHtml(robots)}" />
  <link rel="canonical" href="${escapeHtml(canonicalUrl)}" />${prevLinkHtml}${nextLinkHtml}
  <link rel="icon" type="image/svg+xml" href="${escapeHtml(LEDGER_EMBLEM_SVG)}" />
  <link rel="alternate" type="application/atom+xml" title="RaggieSoft Studio Updates (Atom Feed)" href="${SITE_ORIGIN}/feed.xml" />
  <link rel="alternate" type="application/feed+json" title="RaggieSoft Studio Updates (JSON Feed)" href="${SITE_ORIGIN}/feed.json" />

  <meta property="og:site_name" content="RaggieSoft Studio Updates" />
  <meta property="og:locale" content="en_US" />
  <meta property="og:logo" content="https://assets.raggiesoft.com/common/images/favicons/web-app-manifest-512x512.png" />
  <meta property="og:type" content="${escapeHtml(ogType)}" />
  <meta property="og:title" content="${escapeHtml(safeTitle)}" />
  <meta property="og:description" content="${escapeHtml(safeDesc)}" />
  <meta property="og:url" content="${escapeHtml(canonicalUrl)}" />
  <meta property="og:image" content="${escapeHtml(ogImage)}" />
  <meta property="og:image:secure_url" content="${escapeHtml(ogImage)}" />
  <meta property="og:image:type" content="image/jpeg" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta property="og:image:alt" content="${escapeHtml(ogImageAlt)}" />

  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escapeHtml(safeTitle)}" />
  <meta name="twitter:description" content="${escapeHtml(safeDesc)}" />
  <meta name="twitter:image" content="${escapeHtml(ogImage)}" />
  <meta name="twitter:image:alt" content="${escapeHtml(ogImageAlt)}" />

  <script>
    (function () {
      try {
        var m = window.localStorage.getItem('rs_updates_lamp_mode');
        if (m === 'light' || m === 'dark') {
          document.documentElement.setAttribute('data-lamp-mode', m);
        }
      } catch (e) {}
    })();
  </script>

  <link rel="stylesheet" href="${CDN_ORIGIN}/common/css/raggiesoft-network.css?v=${NETWORK_ASSET_VERSION}" />
  <link rel="stylesheet" href="${escapeHtml(cssHref)}" />
  ${jsonLdHtml}
  <script async src="https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}"></script>
  <script>
    window.dataLayer = window.dataLayer || [];
    function gtag(){dataLayer.push(arguments);}
    gtag('js', new Date());
    (function () {
      var cfg = { anonymize_ip: true };
      var socialEvt = null;
      try {
        var u = new URL(window.location.href);
        var sp = u.searchParams;
        var ref = (document.referrer || '').toLowerCase();
        var fbSrc = ref.indexOf('instagram.com') !== -1 ? 'instagram' : (ref.indexOf('threads.net') !== -1 ? 'threads' : 'facebook');
        var clickMap = [['fbclid', fbSrc, 'social'], ['mibextid', 'facebook', 'social'], ['sfnsn', 'facebook', 'social'], ['fb_source', 'facebook', 'social'], ['fb_ref', 'facebook', 'social'], ['igshid', 'instagram', 'social'], ['igsh', 'instagram', 'social'], ['ttclid', 'tiktok', 'social'], ['li_fat_id', 'linkedin', 'social'], ['twclid', 'x', 'social'], ['rdt_cid', 'reddit', 'social'], ['msclkid', 'bing', 'cpc']];
        for (var i = 0; i < clickMap.length; i++) {
          if (sp.has(clickMap[i][0])) {
            if (!sp.has('utm_source')) cfg.campaign_source = clickMap[i][1];
            if (!sp.has('utm_medium')) cfg.campaign_medium = clickMap[i][2];
            if (!sp.has('utm_campaign')) cfg.campaign_name = clickMap[i][1] + '_share';
            socialEvt = { social_network: clickMap[i][1], click_id_param: clickMap[i][0], landing_path: u.pathname || '/' };
            break;
          }
        }
        var noiseKeys = ['fbclid', 'mibextid', 'sfnsn', 'fb_action_ids', 'fb_action_types', 'fb_source', 'fb_ref', 'igshid', 'igsh', 'ttclid', 'li_fat_id', 'twclid', 'rdt_cid', 'msclkid'];
        var stripped = false;
        for (var j = 0; j < noiseKeys.length; j++) { if (sp.has(noiseKeys[j])) { sp.delete(noiseKeys[j]); stripped = true; } }
        if (stripped) {
          var cleanQuery = sp.toString();
          var cleanRel = u.pathname + (cleanQuery ? '?' + cleanQuery : '') + u.hash;
          cfg.page_location = u.origin + cleanRel;
          var cleanBar = function () { try { if (window.history && typeof window.history.replaceState === 'function') window.history.replaceState(window.history.state, '', cleanRel); } catch (e2) {} };
          if (document.readyState === 'complete') cleanBar(); else window.addEventListener('load', cleanBar, { once: true });
        }
      } catch (e) {}
      gtag('config', '${GA_MEASUREMENT_ID}', cfg);
      if (socialEvt) gtag('event', 'social_click_arrival', socialEvt);
    })();
  </script>
</head>
<body>
  <a class="skip-link" href="#main-content">Skip to main content</a>
  <nav class="rs-network-bar" aria-label="RaggieSoft Ecosystem Network">
    <div class="rs-network-bar-inner">
      <span class="rs-network-label">✦ RaggieSoft Network:</span>
      <ul class="rs-network-links">
        <li><a href="https://raggiesoft.com">🌐 Hub</a></li>
        <li><a href="https://updates.raggiesoft.com" aria-current="page" class="is-active">📰 Updates</a></li>
        <li><a href="https://jessica.raggiesoft.com">🛡️ Jessica</a></li>
        <li><a href="https://books.raggiesoft.com">📚 Books</a></li>
        <li><a href="https://music.raggiesoft.com">🎧 Music</a></li>
        <li><a href="https://lore.raggiesoft.com">🧭 Lore</a></li>
        <li><a href="https://waystation.raggiesoft.com">🔮 Waystation</a></li>
      </ul>
    </div>
  </nav>

  <header class="site-header" data-theme="dark">
    <div class="header-inner">
      <a class="brand-link" href="/">
        <img class="brand-emblem" src="${escapeHtml(LEDGER_EMBLEM_SVG)}" width="32" height="32" alt="" aria-hidden="true" />
        <span class="brand-text-group">
          <span class="brand-title">RaggieSoft Updates</span>
          <span class="brand-subtitle">Hallie &amp; Jonah’s Cloudbrook Hollow Dispatch Desk · Vaeloria</span>
        </span>
      </a>

      <button
        type="button"
        class="rs-mobile-header-toggle"
        data-rs-mobile-toggle
        data-open-label="Open navigation menu"
        data-close-label="Close navigation menu"
        aria-expanded="false"
        aria-controls="header-navigation-panel"
        aria-label="Open navigation menu"
      >
        <svg class="rs-icon-bars" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" aria-hidden="true">
          <line x1="3" y1="6" x2="21" y2="6"></line>
          <line x1="3" y1="12" x2="21" y2="12"></line>
          <line x1="3" y1="18" x2="21" y2="18"></line>
        </svg>
        <svg class="rs-icon-close" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" aria-hidden="true">
          <line x1="18" y1="6" x2="6" y2="18"></line>
          <line x1="6" y1="6" x2="18" y2="18"></line>
        </svg>
      </button>

      <div id="header-navigation-panel" class="header-nav-panel" data-rs-collapsible="true">
        <nav aria-label="Dispatch navigation">
          <ul class="primary-nav-list">
            ${navLinksHtml}
          </ul>
        </nav>

        <div class="lamp-switcher" role="group" aria-label="Reading lamp palette">
          <button type="button" class="lamp-btn" data-lamp-btn="light" aria-pressed="false">Daylight</button>
          <button type="button" class="lamp-btn" data-lamp-btn="auto" aria-pressed="true">Auto</button>
          <button type="button" class="lamp-btn" data-lamp-btn="dark" aria-pressed="false">Evening</button>
        </div>
      </div>
    </div>
  </header>

  <main id="main-content" class="main-container" tabindex="-1">
    ${mainHtml}
  </main>

  <footer class="site-footer">
    <div class="footer-inner">
      <div>
        <strong>RaggieSoft Studio Updates (` +
    `updates.raggiesoft.com` +
    `)</strong> — Curated side by side from Cloudbrook Hollow in Vaeloria by Vaeloria’s creators and keepers, maternal cousins Hallie Sutton &amp; Jonah Holbrook. Strictly read-only studio release dispatches; user comments are never accepted.
      </div>
      <ul class="footer-links">
        <li><a href="/">Latest Dispatches</a></li>
        <li><a href="/archive">Full Chronological Ledger</a></li>
        <li><a href="/about">Meet Hallie &amp; Jonah</a></li>
        <li><a href="/feed.xml">Atom XML Feed</a></li>
        <li><a href="/feed.json">JSON Feed</a></li>
        <li><a href="https://waystation.raggiesoft.com">The Uncharted Waystation</a></li>
        <li><a href="https://raggiesoft.com">RaggieSoft Home</a></li>
        <li><a href="https://books.raggiesoft.com">Ocean View Archives</a></li>
        <li><a href="https://music.raggiesoft.com">The Listening Room</a></li>
        <li><a href="https://raggiesoft.com/about/privacy">Privacy Policy</a></li>
        <li><a href="https://raggiesoft.com/about/terms">Terms of Service</a></li>
      </ul>
      <p class="fictitious-disclaimer">
        <strong>Licensing &amp; Fictitious Persons &amp; Entities Notice:</strong> Source code is licensed under the <strong>MIT License</strong>; narrative prose, character profiles, and original artwork are licensed under <strong>CC BY-SA 4.0</strong> (commercial licensing via <a href="https://raggiesoft.com/raggiesoft-media/licensing/commercial">RaggieSoft Media</a>). All narrative characters (including Hallie Sutton, Jonah Holbrook, Rebecca Winslow Sutton, and Diane Winslow Holbrook), realms (Vaeloria, Cloudbrook Hollow), bands, biographies, universities (CPI, VDU, The Forgers, The Crucible), corporations (OmniCorp, Apex Records, Engine Room Records, LLC, Prairie Coachworks, Sainte-Claire), transit agencies (BRT, CVTA), legal filings, and story events referenced across RaggieSoft properties are works of fiction.
      </p>
    </div>
  </footer>

  <dialog
    id="dispatch-lightbox"
    class="dispatch-lightbox"
    aria-labelledby="dispatch-lightbox-caption"
  >
    <div class="dispatch-lightbox-frame">
      <div class="dispatch-lightbox-topbar">
        <span id="dispatch-lightbox-counter" class="dispatch-lightbox-counter">Plate 1 of 1</span>
        <button
          id="dispatch-lightbox-close"
          type="button"
          class="dispatch-lightbox-close"
          aria-label="Close enlarged illustration"
        >
          Close &times;
        </button>
      </div>
      <div class="dispatch-lightbox-stage">
        <button
          id="dispatch-lightbox-prev"
          type="button"
          class="dispatch-lightbox-nav hidden"
          aria-label="Previous illustration in this dispatch"
        >
          &larr;
        </button>
        <img id="dispatch-lightbox-img" class="dispatch-lightbox-img" src="" alt="" />
        <button
          id="dispatch-lightbox-next"
          type="button"
          class="dispatch-lightbox-nav hidden"
          aria-label="Next illustration in this dispatch"
        >
          &rarr;
        </button>
      </div>
      <p id="dispatch-lightbox-caption" class="dispatch-lightbox-caption"></p>
    </div>
  </dialog>

  <script src="${escapeHtml(jsHref)}" defer></script>
  <script src="${CDN_ORIGIN}/common/js/raggiesoft-portal-i18n.js?v=${NETWORK_ASSET_VERSION}" defer></script>
  <script src="${CDN_ORIGIN}/common/js/raggiesoft-network.js?v=${NETWORK_ASSET_VERSION}" defer></script>
</body>
</html>
`;
}

// ----------------------------------------------------------------------------
// 7. INDIVIDUAL DISPATCH CARD, MEDIA GALLERY, & PAGE TEMPLATES
// ----------------------------------------------------------------------------
/**
 * Renders optional frontmatter `images:` as a museum-style single plate or
 * multi-plate gallery inside a Dispatch card. When no images are provided on
 * a dispatch, returns `''` so text-only updates stay crisp and compact.
 */
function renderDispatchMediaHtml(entry, eagerFirstImage = false) {
  if (!Array.isArray(entry.images) || entry.images.length === 0) {
    return '';
  }

  const count = entry.images.length;
  const layoutClass =
    count === 1
      ? 'dispatch-media--single'
      : `dispatch-media--gallery dispatch-media--count-${Math.min(count, 4)}`;
  const groupAttrs =
    count > 1
      ? ` role="group" aria-label="Dispatch artwork gallery (${count} plates)"`
      : '';

  const figuresHtml = entry.images
    .map((img, idx) => {
      const isLeadFeatured = count === 3 && idx === 0;
      const figClasses = [
        'dispatch-figure',
        `dispatch-figure--${img.orientation}`,
        isLeadFeatured ? 'dispatch-figure--lead' : ''
      ]
        .filter(Boolean)
        .join(' ');

      const loadingMode = eagerFirstImage && idx === 0 ? 'eager' : 'lazy';
      const zoomLabel =
        count > 1 ? `Plate ${idx + 1} of ${count} · Expand` : 'Expand Plate';
      const captionInner = img.caption ? renderInlineMarkdown(img.caption) : '';
      const hrefLinkHtml = img.href
        ? ` <a class="dispatch-figcaption-link" href="${escapeHtml(img.href)}">Open Scene &rarr;</a>`
        : '';
      const figcaptionHtml =
        captionInner || hrefLinkHtml
          ? `<figcaption class="dispatch-figcaption">${captionInner}${hrefLinkHtml}</figcaption>`
          : '';

      return `<figure class="${figClasses}">
          <button
            type="button"
            class="dispatch-lightbox-trigger"
            data-lightbox-open
            data-lightbox-group="update-${entry.number}"
            data-lightbox-index="${idx}"
            data-lightbox-src="${escapeHtml(img.url)}"
            data-lightbox-alt="${escapeHtml(img.alt)}"
            data-lightbox-caption="${escapeHtml(img.caption || img.alt)}"
            data-lightbox-width="${img.width}"
            data-lightbox-height="${img.height}"
            aria-label="Enlarge plate ${idx + 1} of ${count}: ${escapeHtml(clampMetaText(img.caption || img.alt, 90))}"
          >
            <img
              src="${escapeHtml(img.url)}"
              width="${img.width}"
              height="${img.height}"
              alt="${escapeHtml(img.alt)}"
              loading="${loadingMode}"
              decoding="async"
            />
            <span class="dispatch-zoom-pill" aria-hidden="true">${escapeHtml(zoomLabel)}</span>
          </button>
          ${figcaptionHtml}
        </figure>`;
    })
    .join('\n        ');

  return `<div class="dispatch-media ${layoutClass}"${groupAttrs}>
        ${figuresHtml}
      </div>`;
}

/**
 * Renders static `<figure>` plates for Atom XML and JSON Feed readers (where
 * interactive `<button>`/`<dialog>` lightboxes do not execute).
 */
function renderFeedMediaHtml(entry) {
  if (!Array.isArray(entry.images) || entry.images.length === 0) {
    return '';
  }
  const figures = entry.images
    .map((img) => {
      const cap = img.caption ? `<figcaption>${renderInlineMarkdown(img.caption)}</figcaption>` : '';
      return `<figure><img src="${escapeHtml(img.url)}" width="${img.width}" height="${img.height}" alt="${escapeHtml(img.alt)}" />${cap}</figure>`;
    })
    .join('\n');
  return `${figures}\n`;
}

function renderDispatchCard(entry, totalCount, isPermalinkPage = false, eagerMedia = false) {
  const isLatest = entry.number === totalCount;
  const latestBadgeHtml = isLatest ? `<span class="latest-pill">Newest Dispatch</span>` : '';
  const plateCountBadgeHtml =
    entry.images.length > 0
      ? `<span class="plate-count-pill">${entry.images.length} ${entry.images.length === 1 ? 'Plate' : 'Plates'}</span>`
      : '';
  const areasPipe = entry.areas.join('|');
  const filterAttrs = isPermalinkPage
    ? ''
    : `\n      data-dispatch-card\n      data-areas="${escapeHtml(areasPipe)}"\n      data-search-text="${escapeHtml(
        [`#${entry.number}`, `Update #${entry.number}`, entry.title, entry.summary, entry.areas.join(' ')].join(' ')
      )}"`;

  const areaTagsHtml = entry.areas
    .map((area) => `<span class="area-tag">${escapeHtml(area)}</span>`)
    .join('');

  const mediaHtml = renderDispatchMediaHtml(entry, isPermalinkPage || eagerMedia);

  const linksHtml =
    entry.links.length > 0
      ? `<div class="dispatch-links">
          ${entry.links
            .map(
              (lnk, idx) =>
                `<a class="btn ${idx === 0 ? 'btn-primary' : 'btn-outline'}" href="${escapeHtml(lnk.url)}">${escapeHtml(lnk.label)} &rarr;</a>`
            )
            .join('\n          ')}
          ${
            !isPermalinkPage
              ? `<a class="btn btn-outline" href="/entry/${escapeHtml(entry.slug)}">Permanent Link (#${entry.number})</a>`
              : ''
          }
        </div>`
      : !isPermalinkPage
        ? `<div class="dispatch-links"><a class="btn btn-outline" href="/entry/${escapeHtml(entry.slug)}">Permanent Link (#${entry.number})</a></div>`
        : '';

  const headingHtml = isPermalinkPage
    ? `<h1 class="dispatch-title">${escapeHtml(entry.title)}</h1>`
    : `<h2 class="dispatch-title"><a href="/entry/${escapeHtml(entry.slug)}">${escapeHtml(entry.title)}</a></h2>`;

  return `<article
      class="dispatch-card"
      id="update-${entry.number}"${filterAttrs}
    >
      <div class="dispatch-meta-top">
        <span class="update-number-badge">Update #${entry.number}</span>
        ${latestBadgeHtml}
        ${plateCountBadgeHtml}
        <time class="dispatch-timestamp" datetime="${escapeHtml(entry.timestamp)}">${escapeHtml(entry.fullLabel)}</time>
      </div>
      ${headingHtml}
      <p class="dispatch-byline">Stamped in Cloudbrook Hollow, Vaeloria by <strong>${escapeHtml(entry.byline)}</strong></p>
      <div class="dispatch-areas" aria-label="Updated areas">
        ${areaTagsHtml}
      </div>
      ${mediaHtml}
      <div class="dispatch-prose">
        ${entry.bodyHtml}
      </div>
      ${linksHtml}
    </article>`;
}

/**
 * Returns the canonical URL path for 1-indexed stream page `pageNum`
 * (`/` for Page 1; `/page/2`, `/page/3`, ... for subsequent pages).
 */
function getStreamPagePath(pageNum) {
  return pageNum <= 1 ? '/' : `/page/${pageNum}`;
}

/**
 * Computes windowed page items (`[1, 'ellipsis', 4, 5, 6, 'ellipsis', 12]`)
 * so pagination controls stay compact on mobile even across dozens of pages.
 */
function getWindowedPageTokens(currentPage, totalPages) {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const pages = new Set([1, totalPages, currentPage, currentPage - 1, currentPage + 1]);
  if (currentPage <= 3) {
    pages.add(2);
    pages.add(3);
    pages.add(4);
  }
  if (currentPage >= totalPages - 2) {
    pages.add(totalPages - 1);
    pages.add(totalPages - 2);
    pages.add(totalPages - 3);
  }
  const sorted = Array.from(pages)
    .filter((p) => p >= 1 && p <= totalPages)
    .sort((a, b) => a - b);

  const tokens = [];
  for (let i = 0; i < sorted.length; i++) {
    if (i > 0 && sorted[i] - sorted[i - 1] > 1) {
      tokens.push('ellipsis');
    }
    tokens.push(sorted[i]);
  }
  return tokens;
}

/**
 * Renders the accessible `<nav class="pagination-nav">` bar for navigating
 * `/`, `/page/2`, `/page/3`, ... when `totalPages > 1`.
 */
function renderPaginationNav({
  currentPage,
  totalPages,
  pageEntries,
  totalCount,
  position = 'bottom'
}) {
  if (totalPages <= 1 || pageEntries.length === 0) {
    return '';
  }

  const highNum = pageEntries[0].number;
  const lowNum = pageEntries[pageEntries.length - 1].number;
  const prevHref = currentPage > 1 ? getStreamPagePath(currentPage - 1) : '';
  const nextHref = currentPage < totalPages ? getStreamPagePath(currentPage + 1) : '';

  const prevControlHtml = prevHref
    ? `<a class="page-btn page-btn--step" href="${escapeHtml(prevHref)}" rel="prev" aria-label="Newer dispatches, Page ${currentPage - 1}">&larr; Newer</a>`
    : `<span class="page-btn page-btn--step is-disabled" aria-disabled="true">&larr; Newer</span>`;

  const nextControlHtml = nextHref
    ? `<a class="page-btn page-btn--step" href="${escapeHtml(nextHref)}" rel="next" aria-label="Older dispatches, Page ${currentPage + 1}">Older &rarr;</a>`
    : `<span class="page-btn page-btn--step is-disabled" aria-disabled="true">Older &rarr;</span>`;

  const numberTokensHtml = getWindowedPageTokens(currentPage, totalPages)
    .map((tok) => {
      if (tok === 'ellipsis') {
        return `<span class="page-ellipsis" aria-hidden="true">&hellip;</span>`;
      }
      const href = getStreamPagePath(tok);
      const isCurrent = tok === currentPage;
      return isCurrent
        ? `<a class="page-btn is-current" href="${escapeHtml(href)}" aria-current="page" aria-label="Page ${tok}, current page">${tok}</a>`
        : `<a class="page-btn" href="${escapeHtml(href)}" aria-label="Go to page ${tok}">${tok}</a>`;
    })
    .join('\n          ');

  const navLabel =
    position === 'top' ? 'Studio dispatch pages (top)' : 'Studio dispatch pages';

  return `<nav class="pagination-nav pagination-nav--${position}" aria-label="${navLabel}" data-pagination-nav>
      <div class="pagination-summary">
        Showing <strong>Updates #${highNum}&ndash;#${lowNum}</strong> of ${totalCount} &middot; Page ${currentPage} of ${totalPages}
      </div>
      <div class="pagination-controls">
        ${prevControlHtml}
        <div class="pagination-pages">
          ${numberTokensHtml}
        </div>
        ${nextControlHtml}
      </div>
    </nav>`;
}

function buildStreamMainHtml({
  newestFirst,
  pageEntries,
  allAreas,
  currentPage,
  totalPages
}) {
  const totalCount = newestFirst.length;
  const latest = newestFirst[0];
  const highNum = pageEntries[0].number;
  const lowNum = pageEntries[pageEntries.length - 1].number;
  const defaultStatusText =
    totalPages > 1
      ? `Showing Updates #${highNum}–#${lowNum} of ${totalCount} (Page ${currentPage} of ${totalPages})`
      : `Showing all ${totalCount} studio updates (newest first)`;

  const areaPillsHtml = [
    `<button type="button" class="area-pill" data-area-pill="all" aria-pressed="true">All Areas (${totalCount})</button>`,
    ...allAreas.map((area) => {
      const count = newestFirst.filter((e) => e.areas.includes(area)).length;
      return `<button type="button" class="area-pill" data-area-pill="${escapeHtml(area)}" aria-pressed="false">${escapeHtml(area)} (${count})</button>`;
    })
  ].join('\n        ');

  const streamHtml = pageEntries
    .map((entry, idx) => renderDispatchCard(entry, totalCount, false, idx === 0))
    .join('\n\n    ');

  const topIntroHtml =
    currentPage === 1
      ? `<section class="hero-panel" aria-labelledby="hero-heading">
      <div class="hero-grid">
        <div>
          <span class="eyebrow-badge">Cloudbrook Hollow, Vaeloria · Newest First</span>
          <h1 id="hero-heading" class="hero-heading">What’s New Across RaggieSoft</h1>
          <p class="hero-lead">
            Welcome to our running, date-and-time-stamped release ledger! Down in the valley village of <strong>Cloudbrook Hollow</strong>—inside the twin-moon sanctuary realm of <strong>Vaeloria</strong> that maternal cousins <strong>Hallie Sutton</strong> and <strong>Jonah Holbrook</strong> created together—every new chapter, song, bonus dossier, app, and website update arriving from Michael’s macOS or Windows desks is stamped right here over steaming mugs of hot chocolate.
          </p>
          <div class="read-only-notice" role="note">
            <span><strong>Read-Only Village Dispatch Ledger:</strong> Why <em>updates.raggiesoft.com</em> instead of a blog? Every post here is a signed release note written by Hallie &amp; Jonah—we never accept user comments or form submissions, keeping this room peaceful and clutter-free.</span>
          </div>
          <div class="hero-actions">
            <a class="btn btn-primary" href="#dispatch-stream">Jump to Latest (#${totalCount})</a>
            <a class="btn btn-outline" href="/about">Meet Vaeloria’s Creators</a>
            <a class="btn btn-outline" href="/archive">Full Ledger Table</a>
            <a class="btn btn-outline" href="/feed.xml">Subscribe via Feed</a>
          </div>
        </div>

        <figure class="hero-figure">
          <img
            src="${escapeHtml(HERO_DESK_IMAGE)}"
            width="1280"
            height="720"
            alt="Hallie Sutton in a forest-green cable-knit cardigan leaning fondly against her cousin Jonah Holbrook's shoulder at their sunlit oak dispatch desk in Cloudbrook Hollow, Vaeloria, pointing to an open leather ledger beside two ceramic mugs of hot chocolate and a brass lamp."
          />
          <figcaption class="hero-figcaption">
            <strong>Hallie Sutton</strong> (born Oct 14, 2002 · 6:18 AM) &amp; <strong>Jonah Holbrook</strong> (born Oct 14, 2002 · 2:52 PM) at their village desk in Cloudbrook Hollow, Vaeloria.
          </figcaption>
        </figure>
      </div>

      <div class="scoreboard-strip" aria-label="Studio update statistics">
        <div class="stat-tile">
          <div class="stat-label">Running Update Count</div>
          <div class="stat-value">${totalCount} Dispatches</div>
          <div class="stat-sub">${DISPATCHES_PER_PAGE} per page · ${totalPages} ${totalPages === 1 ? 'page' : 'pages'} total</div>
        </div>
        <div class="stat-tile">
          <div class="stat-label">Latest Timestamp</div>
          <div class="stat-value">Update #${latest.number}</div>
          <div class="stat-sub">${escapeHtml(latest.compactLabel)}</div>
        </div>
        <div class="stat-tile">
          <div class="stat-label">Vaeloria Keepers</div>
          <div class="stat-value">Hallie &amp; Jonah</div>
          <div class="stat-sub">Same birthday · Hallie older by 8h 34m</div>
        </div>
        <div class="stat-tile">
          <div class="stat-label">Syndication &amp; Format</div>
          <div class="stat-value">Comment-Free</div>
          <div class="stat-sub"><a href="/feed.xml">Atom XML</a> · <a href="/feed.json">JSON Feed</a></div>
        </div>
      </div>
    </section>`
      : `<section class="page-banner" aria-labelledby="page-banner-heading">
      <div class="page-banner-inner">
        <div>
          <span class="eyebrow-badge">Cloudbrook Hollow Ledger · Page ${currentPage} of ${totalPages}</span>
          <h1 id="page-banner-heading" class="page-banner-heading">Earlier Studio Dispatches (Updates #${highNum}&ndash;#${lowNum})</h1>
          <p class="page-banner-sub">
            Browsing Page ${currentPage} of ${totalPages} in Hallie Sutton &amp; Jonah Holbrook’s chronological Vaeloria release ledger (${DISPATCHES_PER_PAGE} dispatches per page, ${totalCount} total).
          </p>
        </div>
        <div class="hero-actions">
          <a class="btn btn-primary" href="/">&larr; Newest Dispatches (Page 1)</a>
          <a class="btn btn-outline" href="/archive">Full Ledger Table</a>
        </div>
      </div>
    </section>`;

  const topPaginationHtml =
    currentPage > 1
      ? renderPaginationNav({
          currentPage,
          totalPages,
          pageEntries,
          totalCount,
          position: 'top'
        })
      : '';

  const bottomPaginationHtml = renderPaginationNav({
    currentPage,
    totalPages,
    pageEntries,
    totalCount,
    position: 'bottom'
  });

  return `${topIntroHtml}

    <search class="filter-toolbar" aria-label="Filter studio updates">
      <div class="search-row">
        <div class="search-input-wrap">
          <label class="search-label" for="dispatch-search-input">Search All ${totalCount} Dispatches:</label>
          <input
            id="dispatch-search-input"
            class="search-input"
            type="search"
            placeholder="Search across all ${totalPages} pages by title, story world, or #number..."
            autocomplete="off"
          />
        </div>
        <button id="dispatch-clear-btn" type="button" class="btn btn-outline hidden">Reset Filter</button>
        <div
          id="dispatch-filter-status"
          class="filter-status"
          data-default-status="${escapeHtml(defaultStatusText)}"
          data-total-updates="${totalCount}"
          aria-live="polite"
        >
          ${escapeHtml(defaultStatusText)}
        </div>
      </div>
      <div class="area-pills" role="group" aria-label="Filter by studio area">
        ${areaPillsHtml}
      </div>
    </search>

    ${topPaginationHtml}

    <section id="dispatch-stream" class="dispatch-stream" aria-label="Reverse-chronological studio updates">
      <div id="dispatch-page-cards" class="dispatch-stream-cards">
        ${streamHtml}
      </div>
      <div id="dispatch-crosspage-results" class="dispatch-stream-cards hidden" aria-live="polite"></div>
      <div id="dispatch-empty-state" class="empty-state hidden">
        <p><strong>No dispatches matched that filter across our ${totalCount}-entry ledger.</strong> Try clearing your search box or selecting <em>All Areas</em>.</p>
      </div>
    </section>

    ${bottomPaginationHtml}`;
}

function buildAboutMainHtml(totalCount) {
  return `<section class="story-section" aria-labelledby="about-heading">
      <span class="eyebrow-badge">Creators &amp; Keepers of Vaeloria · Cloudbrook Hollow</span>
      <h1 id="about-heading" class="hero-heading">Meet Hallie Sutton &amp; Jonah Holbrook</h1>
      <p class="hero-lead">
        Long before travelers ever stepped through the amber rift into <a href="https://waystation.raggiesoft.com">The Uncharted Waystation</a>, twin-moon <strong>Vaeloria</strong>—with its soothing rose-quartz Hearth-Chord, step-free lanes, and sixteen harmonic portals—was created by maternal first cousins <strong>Hallie Sutton</strong> and <strong>Jonah Holbrook</strong>.
      </p>

      <div class="hero-grid">
        <div class="dispatch-prose">
          <p>
            Why do Hallie and Jonah carry different last names while sharing the exact same birthday? Their mothers—sisters <strong>Rebecca (“Becky”) Winslow Sutton</strong> and <strong>Diane Winslow Holbrook</strong>—grew up best friends and went into labor hours apart on the exact same crisp autumn Monday, <strong>October 14, 2002</strong>, in neighboring maternity rooms.
          </p>
          <p>
            Hallie arrived first at <strong>6:18 AM</strong>, and Jonah arrived that afternoon at <strong>2:52 PM</strong>—making Hallie older by eight hours and thirty-four minutes, a seniority margin she still happily invokes every morning whenever they decide who gets first pour from the hot chocolate saucepan.
          </p>
          <p>
            After weaving Vaeloria into being and raising Keepers’ Hall up on the cliffs for future travelers, Hallie and Jonah looked down into the valley village of <strong>Cloudbrook Hollow</strong> and knew a sanctuary realm needs real neighbors living along its lanes—starting with the two of them. Because the village cottages were still being readied, <strong>only a cozy small one-bedroom flat above the lane was available</strong>, so they moved right in together. Truthfully, they wouldn’t trade it for a palace: they do everything together, whisk rich stovetop hot chocolate (neither of them touches coffee!), tend this Dispatch Desk side by side by day, and share their single cozy bedroom’s wooden queen bed at night—curling up close under their terracotta-and-navy patchwork quilt to cuddle while Vaeloria’s twin moons rise outside the window.
          </p>
        </div>

        <figure class="hero-figure">
          <img
            src="${escapeHtml(QUILT_BEDROOM_IMAGE)}"
            width="1280"
            height="720"
            alt="In the warm dusk light of their small one-bedroom village flat in Cloudbrook Hollow, Vaeloria, Jonah Holbrook and Hallie Sutton cuddle happily propped against pillows under a terracotta-and-navy patchwork quilt beside an amber bedside lamp."
          />
          <figcaption class="hero-figcaption">
            Dusk in Cloudbrook Hollow, Vaeloria: Jonah &amp; Hallie tucked under their patchwork quilt in their one-bedroom village home after stamping the evening’s final dispatch.
          </figcaption>
        </figure>
      </div>

      <div class="cousin-grid">
        <article class="cousin-card">
          <h3>Hallie Sutton</h3>
          <p class="cousin-birth">Born October 14, 2002 at 6:18 AM · Elder by 8 Hours &amp; 34 Minutes</p>
          <p>
            <strong>Co-Creator of Vaeloria &amp; Lead Dispatch Editor.</strong> Hallie shaped Vaeloria’s sunlit orchard terraces and welcoming village proportions alongside Jonah, and writes every dispatch arriving across Vaeloria’s sixteen realm-threads in warm, inviting everyday prose—with two mugs of hot chocolate always within reach.
          </p>
        </article>

        <article class="cousin-card">
          <h3>Jonah Holbrook</h3>
          <p class="cousin-birth">Born October 14, 2002 at 2:52 PM · Same Exact Birthday</p>
          <p>
            <strong>Co-Creator of Vaeloria &amp; Chronometer Keeper.</strong> Jonah tuned Vaeloria’s twin-moon sky clock and step-free causeways alongside Hallie, synchronizes every update’s exact Earth Eastern Time stamp across our ${totalCount}-entry ledger, verifies every link, and happily concedes every “older cousin” tiebreaker with a grin.
          </p>
        </article>
      </div>
    </section>

    <section class="story-section" aria-labelledby="laws-heading">
      <h2 id="laws-heading" class="dispatch-title">Why “Updates” Instead of a Blog? (Zero Comments by Design)</h2>
      <div class="dispatch-prose">
        <p>
          When we first set up our ledger desk in Cloudbrook Hollow, we almost called it a blog—until Hallie and Jonah pointed out a simple truth over steaming mugs of hot chocolate: the word <em>blog</em> makes visitors expect a comment box at the bottom of every post.
        </p>
        <ul>
          <li><strong>No Comment Threads, Ever:</strong> Every entry on <strong>updates.raggiesoft.com</strong> is a signed, read-only studio release dispatch written in Hallie &amp; Jonah’s own voices—nobody ever has to wonder why comments are missing.</li>
          <li><strong>Peaceful &amp; Safe by Design:</strong> Having zero comment forms, login boxes, or user-submitted text means zero spam, zero arguments, and zero open input surfaces anywhere on the site.</li>
          <li><strong>Newest First, From Every Desk:</strong> Whether an update ships during a morning session on macOS or an evening build on Windows, it chimes across Vaeloria’s archways, receives its permanent sequence number from <strong>Update #1</strong> upward, and appears newest-first right at the top of the page.</li>
        </ul>
        <p>
          Want to read the full story of how Hallie and Jonah created Vaeloria and made their home together in Cloudbrook Hollow? Watch for their upcoming novel in <a href="https://books.raggiesoft.com">Ocean View Archives</a> alongside <a href="https://waystation.raggiesoft.com">The Uncharted Waystation</a>!
        </p>
      </div>
      <div class="hero-actions">
        <a class="btn btn-primary" href="/">Read the Latest Dispatches</a>
        <a class="btn btn-outline" href="https://waystation.raggiesoft.com">Visit The Uncharted Waystation</a>
        <a class="btn btn-outline" href="https://books.raggiesoft.com">Visit Ocean View Archives</a>
      </div>
    </section>`;
}

function buildArchiveMainHtml(newestFirst) {
  const rowsHtml = newestFirst
    .map((entry) => {
      const thumbHtml =
        entry.images.length > 0
          ? `<a class="ledger-thumb-link" href="/entry/${escapeHtml(entry.slug)}" tabindex="-1" aria-hidden="true">
                <img class="ledger-thumb-img" src="${escapeHtml(entry.images[0].url)}" width="96" height="54" alt="" loading="lazy" decoding="async" />
              </a>`
          : '';
      const platesNote =
        entry.images.length > 0
          ? ` <span class="plate-count-pill">${entry.images.length} ${entry.images.length === 1 ? 'Plate' : 'Plates'}</span>`
          : '';
      return `<tr>
            <td><span class="update-number-badge">#${entry.number}</span></td>
            <td><time datetime="${escapeHtml(entry.timestamp)}">${escapeHtml(entry.compactLabel)}</time></td>
            <td>
              <div class="ledger-entry-cell">
                ${thumbHtml}
                <div>
                  <strong><a href="/entry/${escapeHtml(entry.slug)}">${escapeHtml(entry.title)}</a></strong>${platesNote}
                  <div class="stat-sub">${escapeHtml(entry.summary)}</div>
                </div>
              </div>
            </td>
            <td>${entry.areas.map((a) => `<span class="area-tag">${escapeHtml(a)}</span>`).join(' ')}</td>
          </tr>`;
    })
    .join('\n          ');

  return `<section class="story-section" aria-labelledby="archive-heading">
      <span class="eyebrow-badge">Cloudbrook Hollow Ledger Index · Vaeloria</span>
      <h1 id="archive-heading" class="hero-heading">Full Chronological Ledger (${newestFirst.length} Dispatches)</h1>
      <p class="hero-lead">
        Every stamped studio dispatch recorded by Hallie Sutton &amp; Jonah Holbrook in Cloudbrook Hollow, Vaeloria—ordered newest on top down to Update #1.
      </p>
      <div class="hero-actions">
        <a class="btn btn-primary" href="/">Back to Card Stream</a>
        <a class="btn btn-outline" href="/feed.xml">Atom XML Feed</a>
        <a class="btn btn-outline" href="/feed.json">JSON Feed</a>
      </div>
    </section>

    <div class="ledger-table-wrap">
      <table class="ledger-table">
        <thead>
          <tr>
            <th scope="col">No.</th>
            <th scope="col">Date &amp; Time (Eastern)</th>
            <th scope="col">Release Dispatch</th>
            <th scope="col">Areas</th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml}
        </tbody>
      </table>
    </div>`;
}

function buildSingleEntryMainHtml(entry, totalCount, olderEntry, newerEntry) {
  const olderHtml = olderEntry
    ? `<a class="stepper-card" href="/entry/${escapeHtml(olderEntry.slug)}">
        <span class="stepper-dir">&larr; Earlier Dispatch (Update #${olderEntry.number})</span>
        <span class="stepper-title">${escapeHtml(olderEntry.title)}</span>
      </a>`
    : `<a class="stepper-card" href="/archive">
        <span class="stepper-dir">Beginning of Ledger</span>
        <span class="stepper-title">View Full Chronological Index &rarr;</span>
      </a>`;

  const newerHtml = newerEntry
    ? `<a class="stepper-card" href="/entry/${escapeHtml(newerEntry.slug)}">
        <span class="stepper-dir">Newer Dispatch (Update #${newerEntry.number}) &rarr;</span>
        <span class="stepper-title">${escapeHtml(newerEntry.title)}</span>
      </a>`
    : `<a class="stepper-card" href="/">
        <span class="stepper-dir">You’re Reading the Latest Dispatch</span>
        <span class="stepper-title">Return to Main Updates Stream &rarr;</span>
      </a>`;

  return `<div class="dispatch-stream">
      <p style="margin: 0;"><a href="/">&larr; All Studio Dispatches (${totalCount} Total)</a></p>
      ${renderDispatchCard(entry, totalCount, true)}
    </div>
    <nav class="entry-stepper" aria-label="Adjacent studio updates">
      ${newerHtml}
      ${olderHtml}
    </nav>`;
}

function build404MainHtml() {
  return `<section class="story-section" aria-labelledby="missing-heading">
      <span class="eyebrow-badge">HTTP 404 · Unlisted Dispatch Number</span>
      <h1 id="missing-heading" class="hero-heading">That Dispatch Isn’t in Our Vaeloria Ledger Yet</h1>
      <p class="hero-lead">
        Hallie checked the leather ledger by the window and Jonah flipped all the way back to Update #1, but there isn’t an entry at that web address.
      </p>
      <div class="hero-actions">
        <a class="btn btn-primary" href="/">Go to Latest Studio Dispatches</a>
        <a class="btn btn-outline" href="/archive">Browse Full Ledger</a>
        <a class="btn btn-outline" href="https://waystation.raggiesoft.com">Open The Uncharted Waystation</a>
      </div>
    </section>`;
}

// ----------------------------------------------------------------------------
// 8. ATOM 1.0 XML FEED, JSON FEED 1.1, SITEMAP, & MAIN COMPILER PIPELINE
// ----------------------------------------------------------------------------
function buildAtomFeedXml(newestFirst) {
  const updatedIso = newestFirst[0]?.utcIso || new Date().toISOString();
  const entriesXml = newestFirst
    .map((entry) => {
      const entryUrl = `${SITE_ORIGIN}/entry/${entry.slug}`;
      return `  <entry>
    <id>${escapeXml(entryUrl)}</id>
    <title>${escapeXml(`Update #${entry.number}: ${entry.title}`)}</title>
    <link href="${escapeXml(entryUrl)}" rel="alternate" type="text/html" />
    <published>${escapeXml(entry.utcIso)}</published>
    <updated>${escapeXml(entry.utcIso)}</updated>
    <author>
      <name>${escapeXml(entry.byline)}</name>
    </author>
    <summary>${escapeXml(entry.summary || entry.title)}</summary>
    <content type="html">${escapeXml(`${renderFeedMediaHtml(entry)}${entry.bodyHtml}`)}</content>
  </entry>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <id>${SITE_ORIGIN}/</id>
  <title>RaggieSoft Studio Updates</title>
  <subtitle>Comment-free, timestamped studio release dispatches curated from Cloudbrook Hollow, Vaeloria by Hallie Sutton &amp; Jonah Holbrook.</subtitle>
  <link href="${SITE_ORIGIN}/feed.xml" rel="self" type="application/atom+xml" />
  <link href="${SITE_ORIGIN}/" rel="alternate" type="text/html" />
  <updated>${escapeXml(updatedIso)}</updated>
${entriesXml}
</feed>
`;
}

function buildJsonFeed(newestFirst) {
  return {
    version: 'https://jsonfeed.org/version/1.1',
    title: 'RaggieSoft Studio Updates',
    home_page_url: `${SITE_ORIGIN}/`,
    feed_url: `${SITE_ORIGIN}/feed.json`,
    description:
      'Read-only, reverse-chronological studio release dispatches curated from Cloudbrook Hollow, Vaeloria by maternal cousins Hallie Sutton & Jonah Holbrook.',
    language: 'en-US',
    authors: [{ name: 'Hallie Sutton & Jonah Holbrook', url: `${SITE_ORIGIN}/about` }],
    items: newestFirst.map((entry) => {
      const item = {
        id: `${SITE_ORIGIN}/entry/${entry.slug}`,
        url: `${SITE_ORIGIN}/entry/${entry.slug}`,
        title: `Update #${entry.number}: ${entry.title}`,
        summary: entry.summary || entry.title,
        content_html: `${renderFeedMediaHtml(entry)}${entry.bodyHtml}`,
        date_published: entry.timestamp,
        tags: entry.areas
      };
      if (entry.images.length > 0) {
        item.image = entry.images[0].url;
      }
      return item;
    })
  };
}

function buildSitemapXml(routes) {
  const urlBlocks = routes
    .map(
      (r) => `  <url>
    <loc>${escapeXml(`${SITE_ORIGIN}${r.path === '/' ? '/' : r.path}`)}</loc>
    <lastmod>${escapeXml(r.lastmod)}</lastmod>
  </url>`
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urlBlocks}
</urlset>
`;
}

function writeFileEnsuringDir(targetPath, contents) {
  fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  fs.writeFileSync(targetPath, contents, 'utf8');
}

function runBuild() {
  const startedMs = Date.now();

  fs.rmSync(distRoot, { recursive: true, force: true });
  fs.mkdirSync(path.join(distRoot, 'assets'), { recursive: true });

  const rawCss = fs.readFileSync(path.join(srcRoot, 'styles.css'), 'utf8');
  const rawJs = fs.readFileSync(path.join(srcRoot, 'client.js'), 'utf8');
  const cssHash = crypto.createHash('sha256').update(rawCss).digest('hex').slice(0, 8);
  const jsHash = crypto.createHash('sha256').update(rawJs).digest('hex').slice(0, 8);

  const cssFilename = `styles-${cssHash}.css`;
  const jsFilename = `client-${jsHash}.js`;
  writeFileEnsuringDir(path.join(distRoot, 'assets', cssFilename), rawCss);
  writeFileEnsuringDir(path.join(distRoot, 'assets', jsFilename), rawJs);

  const cssHref = `/assets/${cssFilename}`;
  const jsHref = `/assets/${jsFilename}`;

  const mdFiles = collectMarkdownFiles(entriesRoot);
  if (mdFiles.length === 0) {
    throw new Error(`No Markdown dispatch entries found in ${entriesRoot}`);
  }

  const parsedAsc = mdFiles
    .map((fp) => parseEntryMarkdown(fp))
    .sort((a, b) => a.epochMs - b.epochMs || a.filePath.localeCompare(b.filePath));

  const seenSlugs = new Set();
  parsedAsc.forEach((entry, index) => {
    if (seenSlugs.has(entry.slug)) {
      throw new Error(`Duplicate update slug "${entry.slug}" detected in ${entry.filePath}`);
    }
    seenSlugs.add(entry.slug);
    entry.number = index + 1;
  });

  const newestFirst = [...parsedAsc].reverse();
  const totalCount = newestFirst.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / DISPATCHES_PER_PAGE));
  const latestLastmod = newestFirst[0].isoDateOnly;

  // Slice `newestFirst` into fixed 10-dispatch pages (`page 1` = `/`, `page 2` = `/page/2`, ...).
  const streamPages = [];
  for (let p = 1; p <= totalPages; p++) {
    const startIdx = (p - 1) * DISPATCHES_PER_PAGE;
    streamPages.push({
      pageNum: p,
      entries: newestFirst.slice(startIdx, startIdx + DISPATCHES_PER_PAGE)
    });
  }

  // Build custom 1200x630 OpenGraph cards for `/`, `/page/2`+, `/about`, `/archive`, AND every `/entry/<slug>`!
  const ogManifest = [
    {
      fileSlug: 'og-home',
      badge: `${totalCount} Dispatches · Cloudbrook Hollow`,
      title: 'What’s New Across RaggieSoft',
      subtitle: `Latest: Update #${newestFirst[0].number} · ${newestFirst[0].compactLabel}`,
      areas: ['Books & Crossroads', 'Music & Engine Room', 'Websites'],
      photo: 'desk'
    },
    ...streamPages.slice(1).map((sp) => ({
      fileSlug: `og-page-${sp.pageNum}`,
      badge: `Page ${sp.pageNum} of ${totalPages} · Cloudbrook Hollow`,
      title: `Studio Dispatches (Updates #${sp.entries[0].number}–#${sp.entries[sp.entries.length - 1].number})`,
      subtitle: `${totalCount} Total Dispatches · ${DISPATCHES_PER_PAGE} Per Page`,
      areas: ['Chronological Ledger', 'Vaeloria'],
      photo: 'desk'
    })),
    {
      fileSlug: 'og-about',
      badge: 'Creators & Keepers of Vaeloria',
      title: 'Meet Hallie Sutton & Jonah Holbrook',
      subtitle: 'Same Oct 14 Birthday · One-Bedroom Flat in Cloudbrook Hollow',
      areas: ['Vaeloria', 'Hot Chocolate Only', 'Zero Comments'],
      photo: 'quilt'
    },
    {
      fileSlug: 'og-archive',
      badge: 'Chronological Vaeloria Ledger',
      title: `Full Studio Release Archive (${totalCount} Dispatches)`,
      subtitle: 'Ordered Newest First Down to Update #1',
      areas: ['Complete Ledger', 'Atom & JSON Feeds'],
      photo: 'desk'
    },
    ...newestFirst.map((entry) => ({
      fileSlug: `og-entry-${entry.slug}`,
      badge: `Update #${entry.number} · Cloudbrook Hollow`,
      title: entry.title,
      subtitle: entry.fullLabel,
      areas: entry.areas,
      photo: 'desk',
      customPhotoPath:
        entry.images.find((img) => img.localPath && !img.localPath.toLowerCase().endsWith('.svg'))
          ?.localPath || ''
    }))
  ];
  const hasCustomOgCards = ensureOpenGraphCards(ogManifest);

  const extraAreas = new Set();
  for (const e of newestFirst) {
    for (const a of e.areas) {
      if (!CANONICAL_AREAS.includes(a)) extraAreas.add(a);
    }
  }
  const allAreas = [
    ...CANONICAL_AREAS.filter((a) => newestFirst.some((e) => e.areas.includes(a))),
    ...Array.from(extraAreas).sort()
  ];

  // 1. Emit `/` (`dist/index.html`) AND paginated `/page/2`, `/page/3`, ... (`dist/page/<N>/index.html`)
  const paginatedSitemapRoutes = [];
  for (const sp of streamPages) {
    const p = sp.pageNum;
    const pagePath = getStreamPagePath(p);
    const prevPath = p > 1 ? getStreamPagePath(p - 1) : '';
    const nextPath = p < totalPages ? getStreamPagePath(p + 1) : '';
    const highNum = sp.entries[0].number;
    const lowNum = sp.entries[sp.entries.length - 1].number;

    const outHtmlPath =
      p === 1
        ? path.join(distRoot, 'index.html')
        : path.join(distRoot, 'page', String(p), 'index.html');

    const pageTitle =
      p === 1
        ? 'RaggieSoft Studio Updates — Live From Vaeloria'
        : `Dispatches — Page ${p} of ${totalPages} · RaggieSoft Updates`;

    const metaDescription =
      p === 1
        ? 'Comment-free, timestamped dispatches across RaggieSoft books, music, apps, and sites—curated newest-first in Vaeloria by Hallie Sutton & Jonah Holbrook.'
        : `Page ${p} of ${totalPages} in Hallie Sutton & Jonah Holbrook’s Vaeloria release ledger (Updates #${highNum} down to #${lowNum} of ${totalCount} total).`;

    const ogSlug = p === 1 ? 'og-home' : `og-page-${p}`;

    writeFileEnsuringDir(
      outHtmlPath,
      renderDocumentShell({
        pageTitle,
        metaDescription,
        canonicalPath: pagePath,
        prevPath,
        nextPath,
        activeNav: p === 1 ? '/' : '',
        ogImage: resolveOgUrl(ogSlug, hasCustomOgCards),
        ogImageAlt:
          p === 1
            ? `RaggieSoft Studio Updates (${totalCount} Dispatches) curated from Cloudbrook Hollow, Vaeloria by cousins Hallie Sutton and Jonah Holbrook.`
            : `Page ${p} of ${totalPages} (Updates #${highNum}–#${lowNum}) in RaggieSoft Studio Updates from Cloudbrook Hollow, Vaeloria.`,
        cssHref,
        jsHref,
        jsonLdObject:
          p === 1
            ? {
                '@context': 'https://schema.org',
                '@type': 'Blog',
                name: 'RaggieSoft Studio Updates',
                url: `${SITE_ORIGIN}/`,
                description:
                  'Read-only, reverse-chronological studio release dispatches curated from Cloudbrook Hollow, Vaeloria by Hallie Sutton and Jonah Holbrook.',
                publisher: {
                  '@type': 'Organization',
                  name: 'RaggieSoft',
                  url: 'https://raggiesoft.com'
                }
              }
            : {
                '@context': 'https://schema.org',
                '@type': 'CollectionPage',
                name: `RaggieSoft Studio Updates — Page ${p} of ${totalPages}`,
                url: `${SITE_ORIGIN}${pagePath}`
              },
        mainHtml: buildStreamMainHtml({
          newestFirst,
          pageEntries: sp.entries,
          allAreas,
          currentPage: p,
          totalPages
        })
      })
    );

    if (p > 1) {
      paginatedSitemapRoutes.push({ path: pagePath, lastmod: sp.entries[0].isoDateOnly });
    }
  }

  // 2. Emit `/about` (`dist/about/index.html`)
  writeFileEnsuringDir(
    path.join(distRoot, 'about', 'index.html'),
    renderDocumentShell({
      pageTitle: 'Meet Hallie & Jonah — Creators of Vaeloria',
      metaDescription:
        'Meet maternal cousins Hallie Sutton & Jonah Holbrook (born Oct 14, 2002, 8 hours apart), creators of Vaeloria and keepers of RaggieSoft’s dispatch ledger.',
      canonicalPath: '/about',
      activeNav: '/about',
      ogImage: resolveOgUrl('og-about', hasCustomOgCards),
      ogImageAlt:
        'Hallie Sutton and Jonah Holbrook cuddling under their patchwork quilt in their cozy one-bedroom Cloudbrook Hollow village flat in Vaeloria.',
      cssHref,
      jsHref,
      jsonLdObject: {
        '@context': 'https://schema.org',
        '@type': 'AboutPage',
        name: 'Meet Hallie Sutton & Jonah Holbrook — Creators & Keepers of Vaeloria',
        url: `${SITE_ORIGIN}/about`
      },
      mainHtml: buildAboutMainHtml(totalCount)
    })
  );

  // 3. Emit `/archive` (`dist/archive/index.html`)
  writeFileEnsuringDir(
    path.join(distRoot, 'archive', 'index.html'),
    renderDocumentShell({
      pageTitle: 'Full Chronological Ledger — RaggieSoft Updates',
      metaDescription:
        'Complete reverse-chronological index of every stamped RaggieSoft studio dispatch from Hallie Sutton and Jonah Holbrook in Cloudbrook Hollow, Vaeloria.',
      canonicalPath: '/archive',
      activeNav: '/archive',
      ogImage: resolveOgUrl('og-archive', hasCustomOgCards),
      ogImageAlt: `Complete chronological index of ${totalCount} RaggieSoft Studio Updates from Cloudbrook Hollow, Vaeloria.`,
      cssHref,
      jsHref,
      jsonLdObject: {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: 'Full Chronological Ledger — RaggieSoft Studio Updates',
        url: `${SITE_ORIGIN}/archive`
      },
      mainHtml: buildArchiveMainHtml(newestFirst)
    })
  );

  // 4. Emit `/entry/<slug>` (`dist/entry/<slug>/index.html`) for every update
  const sitemapRoutes = [
    { path: '/', lastmod: latestLastmod },
    ...paginatedSitemapRoutes,
    { path: '/about', lastmod: latestLastmod },
    { path: '/archive', lastmod: latestLastmod }
  ];

  parsedAsc.forEach((entry, ascIndex) => {
    const olderEntry = ascIndex > 0 ? parsedAsc[ascIndex - 1] : null;
    const newerEntry = ascIndex < parsedAsc.length - 1 ? parsedAsc[ascIndex + 1] : null;
    const entryPath = `/entry/${entry.slug}`;
    const entryOgUrl = resolveOgUrl(`og-entry-${entry.slug}`, hasCustomOgCards);

    writeFileEnsuringDir(
      path.join(distRoot, 'entry', entry.slug, 'index.html'),
      renderDocumentShell({
        pageTitle: `#${entry.number}: ${entry.title} — RaggieSoft Updates`,
        metaDescription: entry.summary || entry.title,
        canonicalPath: entryPath,
        ogType: 'article',
        ogImage: entryOgUrl,
        ogImageAlt: `Update #${entry.number} (${entry.compactLabel}): ${entry.title} — stamped in Cloudbrook Hollow, Vaeloria by Hallie Sutton & Jonah Holbrook.`,
        activeNav: '',
        cssHref,
        jsHref,
        jsonLdObject: {
          '@context': 'https://schema.org',
          '@type': 'BlogPosting',
          headline: `Update #${entry.number}: ${entry.title}`,
          image: [entryOgUrl, ...entry.images.map((img) => img.url)],
          datePublished: entry.timestamp,
          dateModified: entry.timestamp,
          url: `${SITE_ORIGIN}${entryPath}`,
          author: {
            '@type': 'Person',
            name: entry.byline
          },
          publisher: {
            '@type': 'Organization',
            name: 'RaggieSoft',
            url: 'https://raggiesoft.com'
          }
        },
        mainHtml: buildSingleEntryMainHtml(entry, totalCount, olderEntry, newerEntry)
      })
    );

    sitemapRoutes.push({ path: entryPath, lastmod: entry.isoDateOnly });
  });

  // 5. Emit `/404.html` (`noindex, follow`)
  writeFileEnsuringDir(
    path.join(distRoot, '404.html'),
    renderDocumentShell({
      pageTitle: 'Dispatch Not Found — RaggieSoft Studio Updates',
      metaDescription: 'The requested studio dispatch could not be found in the Cloudbrook Hollow ledger.',
      canonicalPath: '/404.html',
      ogImage: resolveOgUrl('og-home', hasCustomOgCards),
      robots: 'noindex, follow',
      activeNav: '',
      cssHref,
      jsHref,
      mainHtml: build404MainHtml()
    })
  );

  // 6. Emit `/feed.xml`, `/feed.json`, `/api/latest.json`, `/sitemap.xml`, `/robots.txt`, & IndexNow `.txt`
  writeFileEnsuringDir(path.join(distRoot, 'feed.xml'), buildAtomFeedXml(newestFirst));
  writeFileEnsuringDir(
    path.join(distRoot, 'feed.json'),
    JSON.stringify(buildJsonFeed(newestFirst), null, 2) + '\n'
  );
  writeFileEnsuringDir(
    path.join(distRoot, 'api', 'latest.json'),
    JSON.stringify(
      {
        totalUpdates: totalCount,
        perPage: DISPATCHES_PER_PAGE,
        totalPages,
        latest: {
          number: newestFirst[0].number,
          slug: newestFirst[0].slug,
          title: newestFirst[0].title,
          summary: newestFirst[0].summary,
          timestamp: newestFirst[0].timestamp,
          formattedEastern: newestFirst[0].compactLabel,
          url: `${SITE_ORIGIN}/entry/${newestFirst[0].slug}`,
          image: newestFirst[0].images[0]?.url || null,
          images: newestFirst[0].images.map(({ url, alt, caption, width, height }) => ({
            url,
            alt,
            caption,
            width,
            height
          }))
        }
      },
      null,
      2
    ) + '\n'
  );

  // Emit lightweight `/api/search-index.json` fetched lazily on demand ONLY when
  // a visitor types into the search box or clicks an Area pill—allowing `/` and
  // `/page/N` to search all dispatches across every page while shipping only 10 cards in HTML!
  writeFileEnsuringDir(
    path.join(distRoot, 'api', 'search-index.json'),
    JSON.stringify({
      totalUpdates: totalCount,
      perPage: DISPATCHES_PER_PAGE,
      totalPages,
      entries: newestFirst.map((entry, idx) => ({
        number: entry.number,
        page: Math.floor(idx / DISPATCHES_PER_PAGE) + 1,
        slug: entry.slug,
        title: entry.title,
        summary: entry.summary,
        byline: entry.byline,
        timestamp: entry.timestamp,
        fullLabel: entry.fullLabel,
        isLatest: idx === 0,
        areas: entry.areas,
        plateCount: entry.images.length,
        leadImage: entry.images[0]
          ? {
              url: entry.images[0].url,
              alt: entry.images[0].alt,
              caption: entry.images[0].caption,
              width: entry.images[0].width,
              height: entry.images[0].height,
              orientation: entry.images[0].orientation
            }
          : null,
        links: entry.links,
        searchText: [
          `#${entry.number}`,
          `update #${entry.number}`,
          entry.title,
          entry.summary,
          entry.areas.join(' '),
          entry.fullLabel,
          entry.bodyMarkdown,
          ...entry.images.map((img) => `${img.alt} ${img.caption}`)
        ]
          .join(' ')
          .toLowerCase()
      }))
    }) + '\n'
  );
  writeFileEnsuringDir(path.join(distRoot, 'sitemap.xml'), buildSitemapXml(sitemapRoutes));
  writeFileEnsuringDir(
    path.join(distRoot, 'robots.txt'),
    `# RaggieSoft Studio Updates (${SITE_ORIGIN})\nUser-agent: *\nAllow: /\n\nSitemap: ${SITE_ORIGIN}/sitemap.xml\n`
  );
  writeFileEnsuringDir(path.join(distRoot, `${INDEXNOW_KEY}.txt`), `${INDEXNOW_KEY}\n`);

  const elapsedMs = Date.now() - startedMs;
  console.log(
    `✅ [updates.raggiesoft.com] Built ${totalCount} Vaeloria dispatches (#${totalCount} newest on top) + ${sitemapRoutes.length} canonical routes in ${elapsedMs}ms.`
  );
}

// ----------------------------------------------------------------------------
// 9. OPTIONAL LOCAL STATIC PREVIEW SERVER (`node scripts/build.mjs --serve`)
// ----------------------------------------------------------------------------
function startPreviewServer(port = 4325) {
  const mimeTypes = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.xml': 'application/xml; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.txt': 'text/plain; charset=utf-8'
  };

  const server = http.createServer((req, res) => {
    const cleanUrl = (req.url || '/').split('?')[0];
    if (cleanUrl === '/page/1' || cleanUrl === '/page/1/') {
      res.writeHead(301, { Location: '/' });
      res.end();
      return;
    }
    let candidate = path.join(distRoot, cleanUrl);
    if (fs.existsSync(candidate) && fs.statSync(candidate).isDirectory()) {
      candidate = path.join(candidate, 'index.html');
    } else if (!fs.existsSync(candidate) && fs.existsSync(`${candidate}.html`)) {
      candidate = `${candidate}.html`;
    } else if (!fs.existsSync(candidate) && fs.existsSync(path.join(candidate, 'index.html'))) {
      candidate = path.join(candidate, 'index.html');
    }

    if (!fs.existsSync(candidate)) {
      const p404 = path.join(distRoot, '404.html');
      res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(fs.existsSync(p404) ? fs.readFileSync(p404) : '404 Not Found');
      return;
    }

    const ext = path.extname(candidate).toLowerCase();
    res.writeHead(200, { 'Content-Type': mimeTypes[ext] || 'application/octet-stream' });
    res.end(fs.readFileSync(candidate));
  });

  server.listen(port, '127.0.0.1', () => {
    console.log(`🌙 Cloudbrook Hollow Preview running at http://127.0.0.1:${port}`);
  });
}

runBuild();
if (process.argv.includes('--serve')) {
  startPreviewServer();
}
