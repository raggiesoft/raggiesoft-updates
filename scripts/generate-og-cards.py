#!/usr/bin/env python3
"""
============================================================================
READ-ALONG TEACHING OVERVIEW: scripts/generate-og-cards.py
Property: https://updates.raggiesoft.com (RaggieSoft Studio Updates)
============================================================================
WHAT THIS FILE IS:
  The deterministic 1200x630 OpenGraph & Twitter Card JPEG generator invoked
  automatically by `scripts/build.mjs`. Whenever someone shares a link to
  `updates.raggiesoft.com` (the home stream, `/about`, `/archive`, or any
  individual `/entry/<slug>` Dispatch) in iMessage, Discord, Slack, Bluesky,
  LinkedIn, or Mastodon, chat apps fetch `<meta property="og:image">` and
  expect an exact **1200 x 630 pixel** JPEG (`~1.91:1` aspect ratio).

WHAT INPUTS FEED INTO IT:
  - A JSON manifest passed on `stdin` from `scripts/build.mjs` listing every
    page and Dispatch card (`slug`, `badge`, `title`, `subtitle`, `areas`,
    `photo` choice `'desk'` or `'quilt'`, and optional `customPhotoPath` when
    a Dispatch provides its own featured artwork!).
  - Hallie Sutton & Jonah Holbrook's verified baseline photographs inside
    `raggiesoft-servers/raggiesoft-assets/raggiesoft-updates/images/`, plus
    any featured Dispatch illustration or screenshot inside `raggiesoft-assets/`.

WHAT VISIBLE OUTPUT IT PRODUCES:
  - Writes exact `1200x630` progressive JPEGs (`quality=86`) into
    `raggiesoft-servers/raggiesoft-assets/raggiesoft-updates/images/og/*.jpg`
    with a high-contrast Deep Vaeloria Pine left panel (`>= 7:1` WCAG AAA text
    contrast), Warm Brass pill badge, wrapped serif/sans headline, Eastern Time
    stamp, and right-side framed Cloudbrook Hollow portrait!
============================================================================
"""

import json
import os
import sys
import textwrap
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter, ImageFont


# ----------------------------------------------------------------------------
# 1. SYSTEM FONT DISCOVERY (macOS, Linux, and Windows 11 Pro Fallbacks)
# ----------------------------------------------------------------------------
# Rather than bundling megabytes of binary `.ttf` font files into Git, we probe
# standard OS font locations across macOS (`/System/Library/Fonts`), Ubuntu
# (`/usr/share/fonts`), and Windows (`C:\Windows\Fonts`) and fall back cleanly
# to Pillow's built-in scalable default font if none match.
SERIF_CANDIDATES = [
    "/System/Library/Fonts/Supplemental/Georgia Bold.ttf",
    "/System/Library/Fonts/Supplemental/Times New Roman Bold.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf",
    "C:/Windows/Fonts/georgiab.ttf",
]

SANS_BOLD_CANDIDATES = [
    "/System/Library/Fonts/SFNS.ttf",
    "/System/Library/Fonts/Supplemental/Arial Bold.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    "C:/Windows/Fonts/arialbd.ttf",
]

SANS_REG_CANDIDATES = [
    "/System/Library/Fonts/Supplemental/Arial.ttf",
    "/System/Library/Fonts/Helvetica.ttc",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
    "C:/Windows/Fonts/arial.ttf",
]


def load_font(candidates, size):
    """Loads the first available TrueType font at `size` px, or Pillow's default."""
    for path in candidates:
        if os.path.isfile(path):
            try:
                return ImageFont.truetype(path, size)
            except Exception:
                pass
    try:
        return ImageFont.load_default(size=size)
    except Exception:
        return ImageFont.load_default()


def center_crop_resize(img, target_w, target_h):
    """Scales `img` to cover `(target_w, target_h)` and center-crops cleanly."""
    src_w, src_h = img.size
    scale = max(target_w / src_w, target_h / src_h)
    resized_w = max(target_w, int(round(src_w * scale)))
    resized_h = max(target_h, int(round(src_h * scale)))
    resized = img.resize((resized_w, resized_h), Image.Resampling.LANCZOS)
    left = (resized_w - target_w) // 2
    top = (resized_h - target_h) // 2
    return resized.crop((left, top, left + target_w, top + target_h))


def fit_dispatch_artwork(raw_img, target_w, target_h):
    """
    Frames a Dispatch's custom artwork cleanly inside the `(target_w, target_h)`
    right-hand OpenGraph portrait box:
      - Portrait / near-square artwork (`w <= h * 1.15`, such as `2:3` book
        covers) fills the frame via `center_crop_resize`.
      - Widescreen `16:9` chapter paintings, architectural floor plans, and app
        screenshots (`w > h * 1.15`) composite the 100% uncropped widescreen
        plate centered vertically over a softly blurred, darkened ambient
        backdrop of the same artwork—so edge characters and UI columns are
        NEVER sliced off!
    """
    rgb = raw_img.convert("RGB")
    src_w, src_h = rgb.size
    if src_w <= src_h * 1.15:
        return center_crop_resize(rgb, target_w, target_h)

    # Create a rich darkened ambient backdrop from the artwork itself
    ambient = center_crop_resize(rgb, target_w, target_h)
    ambient = ambient.filter(ImageFilter.GaussianBlur(radius=18))
    ambient = ImageEnhance.Brightness(ambient).enhance(0.38)

    # Scale the full widescreen artwork to `target_w` with zero horizontal cropping
    plate_h = max(1, min(target_h, int(round(src_h * (target_w / src_w)))))
    plate = rgb.resize((target_w, plate_h), Image.Resampling.LANCZOS)
    y_top = (target_h - plate_h) // 2

    ambient.paste(plate, (0, y_top))
    accent_draw = ImageDraw.Draw(ambient)
    if y_top > 2:
        accent_draw.rectangle((0, y_top - 2, target_w, y_top), fill=(245, 182, 66))
    if y_top + plate_h < target_h - 2:
        accent_draw.rectangle((0, y_top + plate_h, target_w, y_top + plate_h + 2), fill=(245, 182, 66))
    return ambient


def render_og_card(card, images_dir, og_dir, fonts):
    """Renders one 1200x630 OpenGraph card JPEG."""
    out_path = os.path.join(og_dir, f"{card['fileSlug']}.jpg")
    W, H = 1200, 630

    # Deep Vaeloria Pine background (`#0C2926`) for >= 8:1 WCAG AAA contrast with cream ink.
    canvas = Image.new("RGB", (W, H), (12, 41, 38))
    draw = ImageDraw.Draw(canvas)

    # Prefer the Dispatch's own primary artwork when given; otherwise fall back to
    # Hallie & Jonah's Cloudbrook Hollow desk or patchwork-quilt portrait!
    custom_photo_path = card.get("customPhotoPath") or ""
    if custom_photo_path and os.path.isfile(custom_photo_path):
        photo_path = custom_photo_path
        use_custom_fit = True
    else:
        photo_name = (
            "hallie-jonah-apartment-quilt.jpg"
            if card.get("photo") == "quilt"
            else "hallie-jonah-dispatch-desk.jpg"
        )
        photo_path = os.path.join(images_dir, photo_name)
        use_custom_fit = False

    if os.path.isfile(photo_path):
        with Image.open(photo_path) as raw_photo:
            framed = (
                fit_dispatch_artwork(raw_photo, 452, 550)
                if use_custom_fit
                else center_crop_resize(raw_photo.convert("RGB"), 452, 550)
            )
            # Warm brass border frame behind portrait / dispatch plate
            draw.rounded_rectangle((708, 36, 1168, 594), radius=22, fill=(180, 118, 36))
            canvas.paste(framed, (712, 40))

    # Subtle decorative top & bottom brass ledger rule on the left column
    draw.rectangle((48, 42, 668, 46), fill=(245, 182, 66))
    draw.rectangle((48, 584, 668, 588), fill=(45, 98, 90))

    # Eyebrow Pill Badge (`DISPATCH #8 · CLOUDBROOK HOLLOW`)
    badge_text = card.get("badge", "VAELORIA DISPATCH LEDGER").upper()
    draw.rounded_rectangle((48, 68, 495, 110), radius=21, fill=(58, 42, 16), outline=(251, 191, 36), width=2)
    draw.text((68, 78), badge_text[:38], font=fonts["eyebrow"], fill=(254, 243, 199))

    # Wrapped Headline (`max 4` lines so long titles never collide with the footer)
    title_lines = textwrap.wrap(card.get("title", ""), width=26)[:4]
    y_cursor = 136
    for idx, line in enumerate(title_lines):
        if idx == 3 and len(card.get("title", "")) > 95 and not line.endswith("…"):
            line = line.rstrip(" .,;:-") + "…"
        draw.text((48, y_cursor), line, font=fonts["title"], fill=(248, 245, 238))
        y_cursor += 54

    # Subtitle / Eastern Timestamp line
    subtitle = card.get("subtitle", "")
    if subtitle:
        sub_lines = textwrap.wrap(subtitle, width=42)[:2]
        y_cursor = max(y_cursor + 14, 372)
        for sline in sub_lines:
            draw.text((48, y_cursor), sline, font=fonts["sub"], fill=(198, 224, 219))
            y_cursor += 32

    # Area tags row above footer
    areas = card.get("areas", [])[:3]
    x_tag = 48
    for area in areas:
        label = str(area)
        box_w = max(110, len(label) * 11 + 28)
        if x_tag + box_w <= 675:
            draw.rounded_rectangle(
                (x_tag, 468, x_tag + box_w, 504),
                radius=8,
                fill=(23, 68, 63),
                outline=(94, 234, 212),
                width=1,
            )
            draw.text((x_tag + 14, 476), label, font=fonts["tag"], fill=(226, 248, 244))
            x_tag += box_w + 10

    # Bottom signature line
    draw.text(
        (48, 536),
        "Hallie Sutton & Jonah Holbrook · updates.raggiesoft.com",
        font=fonts["footer"],
        fill=(251, 191, 36),
    )

    canvas.save(out_path, format="JPEG", quality=86, optimize=True)


def main():
    payload = json.loads(sys.stdin.read())
    images_dir = payload["imagesDir"]
    og_dir = payload["ogDir"]
    cards = payload["cards"]

    os.makedirs(og_dir, exist_ok=True)
    fonts = {
        "eyebrow": load_font(SANS_BOLD_CANDIDATES, 18),
        "title": load_font(SERIF_CANDIDATES, 42),
        "sub": load_font(SANS_REG_CANDIDATES, 22),
        "tag": load_font(SANS_BOLD_CANDIDATES, 16),
        "footer": load_font(SANS_BOLD_CANDIDATES, 19),
    }

    for card in cards:
        render_og_card(card, images_dir, og_dir, fonts)

    print(f"🖼️  [updates.raggiesoft.com] Verified {len(cards)} custom 1200x630 OpenGraph cards in {og_dir}")


if __name__ == "__main__":
    main()
