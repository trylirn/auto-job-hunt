#!/usr/bin/env python3
"""Generate branded 1200x630 Open Graph share images for Eplicant.

Programmatic only (PIL + the site logo + system Noto Sans) — no AI images.
Brand colours from src/index.css: blue #2A89D7 (magnifier), orange #F17821
(rising arrow), deep navy text on clean white.

Counts on the cards were verified against the live API
(https://eplicant.com/api/stats: 52,774 jobs / 13,688 companies) on
2026-12-29 and are rounded DOWN ("50,000+", "13,000+") with the check date
printed on the card, so they stay true as listings grow. Re-run with fresh
counts (and a new DATE_TAG, so social platforms drop their cached card)
whenever the rounded figures change:

    python3 scripts/generate-og-images.py

Output: public/og/og-<DATE_TAG>-<slug>.png
The path -> image mapping lives in ogImageForPath() in src/lib/seo.ts and
functions/_shared/seo.js (keep both in sync with the slugs below).
"""
from PIL import Image, ImageDraw, ImageFont
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "public", "og")
DATE_TAG = "2026-12-29"
CHECKED = "Counts checked 29 December 2026"

W, H = 1200, 630
BLUE = (42, 137, 215)        # #2A89D7 logo blue
DEEP = (18, 74, 122)         # deep blue for headline
NAVY = (16, 42, 67)          # body text
ORANGE = (241, 120, 33)      # #F17821 logo orange
GREY = (90, 107, 124)
LIGHT = (238, 245, 251)      # pale blue panel
WHITE = (255, 255, 255)

FONT_DIR = "/usr/share/fonts/truetype/noto"
def font(name, size):
    return ImageFont.truetype(os.path.join(FONT_DIR, name), size)

F_XB = lambda s: font("NotoSans-ExtraBold.ttf", s)
F_B = lambda s: font("NotoSans-Bold.ttf", s)
F_SB = lambda s: font("NotoSans-SemiBold.ttf", s)
F_R = lambda s: font("NotoSans-Regular.ttf", s)

logo = Image.open(os.path.join(ROOT, "public", "logo.png")).convert("RGBA")
# Trim the white margin baked into logo.png so it sits tight in the header.
bbox = logo.getbbox()
# getbbox on RGBA uses alpha; logo bg is opaque white, so trim near-white.
grey = logo.convert("L").point(lambda p: 0 if p > 245 else 255)
logo = logo.crop(grey.getbbox())


def wrap(draw, text, fnt, max_w):
    words, lines, cur = text.split(), [], ""
    for w in words:
        trial = f"{cur} {w}".strip()
        if draw.textlength(trial, font=fnt) <= max_w or not cur:
            cur = trial
        else:
            lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    return lines


def pill(draw, x, y, text, fill, fg=WHITE, fnt=None):
    fnt = fnt or F_B(27)
    tw = draw.textlength(text, font=fnt)
    draw.rounded_rectangle([x, y, x + tw + 44, y + 52], radius=26, fill=fill)
    draw.text((x + 22, y + 9), text, font=fnt, fill=fg)
    return x + tw + 44


def card(slug, eyebrow, headline, sub, pills, stats, footer=CHECKED):
    """stats: list of (big, small) pairs shown in the bottom band."""
    img = Image.new("RGB", (W, H), WHITE)
    d = ImageDraw.Draw(img)
    # Left brand bar + soft panel behind the stat band.
    d.rectangle([0, 0, 18, H], fill=BLUE)
    d.rectangle([18, H - 132, W, H], fill=LIGHT)
    d.rectangle([18, H - 132, W, H - 124], fill=ORANGE)

    # Header: logo + wordmark left, domain right.
    lh = 92
    lw = int(logo.width * lh / logo.height)
    img.paste(logo.resize((lw, lh), Image.LANCZOS), (64, 44), logo.resize((lw, lh), Image.LANCZOS))
    d.text((64 + lw + 18, 58), "Eplicant", font=F_XB(52), fill=DEEP)
    dom = "eplicant.com"
    d.text((W - 64 - d.textlength(dom, font=F_B(30)), 76), dom, font=F_B(30), fill=ORANGE)

    # Eyebrow + headline + sub.
    y = 154
    d.text((66, y), eyebrow.upper(), font=F_B(26), fill=ORANGE)
    y += 40
    f_head = F_XB(58)
    for line in wrap(d, headline, f_head, W - 140):
        d.text((64, y), line, font=f_head, fill=NAVY)
        y += 68
    y += 6
    for line in wrap(d, sub, F_R(29), W - 160):
        d.text((66, y), line, font=F_R(29), fill=GREY)
        y += 39

    # Eligibility / feature pills.
    x = 66
    py = y + 12
    for i, p in enumerate(pills):
        x = pill(d, x, py, p, BLUE if i % 2 == 0 else ORANGE) + 16

    # Stat band.
    x = 66
    for big, small in stats:
        d.text((x, H - 108), big, font=F_XB(44), fill=DEEP)
        d.text((x, H - 54), small, font=F_SB(24), fill=GREY)
        x += max(d.textlength(big, font=F_XB(44)), d.textlength(small, font=F_SB(24))) + 64
    if footer:
        d.text((W - 64 - d.textlength(footer, font=F_R(21)), H - 132 - 32),
               footer, font=F_R(21), fill=GREY)

    os.makedirs(OUT, exist_ok=True)
    path = os.path.join(OUT, f"og-{DATE_TAG}-{slug}.png")
    img.save(path, optimize=True)
    print(path, img.size, os.path.getsize(path))


JOBS = ("50,000+", "live remote jobs")
COMPANIES = ("13,000+", "companies in directory")
FREE = ("Free", "to search & apply direct")
SALARY = ("Salary", "shown where stated")

card("default", "Global remote job board",
     "Global remote jobs, labelled by who can apply",
     "Every role says worldwide, region or country — so you only open jobs you can actually apply to.",
     ["Worldwide", "Region", "Country"],
     [JOBS, COMPANIES, SALARY])

card("events", "Remote work events",
     "Virtual & in-person remote work events",
     "Career fairs and conferences verified on each organiser's official site, labelled free or paid.",
     ["Free & paid labelled", "Virtual + physical"],
     [JOBS, ("Weekly", "verified & re-scanned")], footer="")

card("pricing", "Membership & pricing",
     "See full listings. Apply direct.",
     "Search free. Membership unlocks full job details, apply links and a daily new-jobs email.",
     ["Free to search", "Daily new-jobs email"],
     [JOBS, COMPANIES], footer="")

card("blog", "Career advice",
     "Remote work career advice that respects your time",
     "Guides on finding, landing and keeping fully remote work — from anywhere in the world.",
     ["Job search", "Interviews", "Remote careers"],
     [JOBS, FREE], footer="")

card("write-for-us", "Guest posts",
     "Write for Eplicant",
     "Share remote-work expertise with a global audience. Sponsored pieces are disclosed; free guest posts include a quality reciprocal link.",
     ["Sponsored (disclosed)", "Free guest post"],
     [JOBS, COMPANIES], footer="")

card("worldwide", "Open to anyone, anywhere",
     "Remote jobs open worldwide",
     "Only roles where the employer explicitly said anyone, anywhere can apply. No guessing, no wasted applications.",
     ["Worldwide", "Explicitly labelled"],
     [JOBS, SALARY])

card("salary", "No salary guessing",
     "Remote jobs with salary stated",
     "Fully remote roles that publish pay up front, each still labelled by who can apply.",
     ["Salary shown", "Apply direct"],
     [JOBS, COMPANIES])

for slug, place in [("africans", "Africans"), ("asia", "Asia"), ("europe", "Europe"),
                    ("north-america", "North America"), ("south-america", "South America"),
                    ("oceania", "Oceania")]:
    prep = "for" if slug == "africans" else "in"
    card(slug, "Remote jobs by continent",
         f"Remote jobs {prep} {place}",
         f"Fully remote roles open to applicants {prep} {place}, labelled by who can apply — worldwide, region or country.",
         [place, "Who-can-apply labels"],
         [JOBS, SALARY])

card("browse", "Browse remote jobs",
     "Remote jobs by type, level, skill & country",
     "Engineering, design, support, operations and more — every listing labelled worldwide, region or country.",
     ["By type", "By country", "By level"],
     [JOBS, COMPANIES])

card("job", "Fully remote role",
     "A fully remote job — check who can apply",
     "See the eligibility label, salary where stated, and apply direct with the employer. No middlemen.",
     ["Who-can-apply label", "Apply direct"],
     [JOBS, COMPANIES])

card("companies", "Companies hiring remotely",
     "13,000+ companies hiring remotely",
     "A permanent directory of employers with live fully remote roles, each labelled by who can apply.",
     ["Live roles", "Eligibility labels"],
     [COMPANIES, JOBS])

card("submit", "For employers",
     "Post a remote job. Reach global applicants.",
     "List your fully remote role or company in front of job seekers worldwide, with clear who-can-apply labels.",
     ["Global audience", "Featured options"],
     [COMPANIES, JOBS], footer="")

card("statistics", "Remote work statistics",
     "Remote work statistics from live listings",
     "Counted from Eplicant's own live jobs and company directory — dated, citable, no survey guesswork.",
     ["Dated & citable", "Live listings"],
     [JOBS, COMPANIES])

card("guides", "Guides & tools",
     "Remote job search guides & tools",
     "Practical guides and free tools for finding fully remote work you are actually eligible for.",
     ["Free tools", "Step by step"],
     [JOBS, FREE], footer="")
