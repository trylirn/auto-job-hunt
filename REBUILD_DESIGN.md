# Eplicant Rebuild — Design & UX Specification

Status: design spec only (no code changed by this document's author).
Branch inspected: `cloudflare-d1`. Stack inspected: Vite + React 18 + React
Router + Tailwind 3.4 + shadcn/ui (Radix) + lucide-react.
Date: 15 December 2026.

## 0. Brief and guardrails

- Keep `public/logo.png` exactly as the brand mark. Change everything else.
- Inspiration is limited to *patterns* seen on worldwide-remote job boards
  (clear worldwide positioning, category/company browsing, a clean scannable
  job list, FAQ, newsletter capture). No text, layout assets, colours, icons
  or copy are copied from any other site. All copy in this spec is original
  and written for Eplicant.
- Data is fresh from launch day and refreshes every 15 minutes from
  Greenhouse, Lever, Ashby and Breezy (automation owned separately). The
  design must therefore (a) surface freshness honestly, and (b) look complete
  and trustworthy on day one, when counts may still be small.
- Preserve existing indexable URLs (`/`, `/remote-jobs`,
  `/remote-jobs/:category`, `/jobs/in`, `/jobs/in/:country`, `/job/:slug`,
  `/blog`, `/blog/:slug`, `/newsletter`, `/submit`, `/about`, `/contact`,
  `/terms`, `/privacy`, `/tools`) and add `/companies` + `/company/:slug`.
  Do not break the house rule in `AGENTS.md`: homepage discovery links stay
  in `src/data/homeInternalLinks.ts`, shared by React and the SEO renderer.

### What is wrong with the current design (why a rebuild, not a reskin)

1. The current palette (warm paper, deep green `#1d6b52`-family, rust) has no
   relationship to the logo's blue/orange, so the logo looks pasted on.
2. Two Google webfonts (Space Grotesk + DM Sans) cost LCP on a job board
   whose users are global and often on slow connections.
3. The homepage masthead is editorial ("The remote-only job board") but the
   job list below it is card-grid-first; job seekers scan rows, not tiles.
4. "Remote" is treated as one thing. The single most useful fact on a
   worldwide board — *can I, where I live, actually apply?* — is not given a
   first-class label.
5. No company browsing, no visible freshness/source signal, no scam-safety
   guidance, and stats that would embarrass a fresh board ("Updated: Daily").

## 1. Brand mark handling

Logo facts (measured): `public/logo.png`, 738×702 px, RGBA but fully opaque —
a blue magnifying glass (median `#2B88D6`) with an orange rising arrow
(median `#F07721`) on a white background. There is no wordmark in the file
and no transparency.

Rules:

- Always place the logo on white or near-white. Never directly on the dark
  ink footer or a coloured hero — the baked-in white square would show.
  In the header, sit it in a white rounded tile (radius 8px, 1px border
  `--border`) at 36×36px, next to the wordmark "Eplicant" set in the system
  sans at 20px/700, letter-spacing −0.02em, colour `--ink`. In the footer,
  reuse the same white tile; do not invert or recolour the mark.
- The file is 486 KB for a 36px slot. Keep the original file untouched, but
  generate resized derivatives at build time (72×72 and 144×144 PNG/WebP)
  and serve via `srcset`; keep `width`/`height` attributes to avoid CLS.
  Favicon/apple-touch-icon continue to use the same mark.
- Do not stretch (aspect ≈ 1.05:1), rotate, add shadows, or place text over it.
- The arrow is the brand's one decorative motif: a short orange "↗"-style
  accent may appear as a 3px underline segment under the active nav item and
  as the "New" tick on job rows. Use it sparingly (see colour budget).

## 2. Colour palette (derived from the logo)

Logo blue `#2B88D6` on white is 3.75:1 and logo orange `#F07721` on white is
2.85:1 — both fine for graphics/large text, neither passes AA for body text.
So each hue gets a darker "text-safe" sibling; the pure logo colours are
reserved for fills, icons, charts and large display accents.

| Token | Hex | Source / role | Contrast |
|---|---|---|---|
| `--ink` | `#0E2233` | Blue-black derived from logo blue; headings/body | 16.2:1 on white |
| `--ink-2` | `#33506B` | Secondary text on white | ~8.4:1 |
| `--muted` | `#4A6175` | Meta text, captions (min 13px) | 6.5:1 on white |
| `--paper` | `#F7FAFC` | Page background (cool, replaces warm paper) | — |
| `--surface` | `#FFFFFF` | Cards, header, job rows | — |
| `--border` | `#D9E4EE` | Hairlines, card borders | decorative |
| `--border-strong` | `#B9CCDD` | Inputs, hover borders | decorative |
| `--blue` (logo) | `#2B88D6` | Logo, icons ≥20px, fills, focus ring, chart | graphic only |
| `--blue-700` | `#1668B0` | Primary buttons, links, active states | 5.8:1 on white; white on it 5.8:1 |
| `--blue-800` | `#0F4E86` | Link/button hover, hero band background | 8.6:1 on white |
| `--blue-50` | `#EAF3FB` | Tinted panels, selected filter chips, hover row | ink on it ~14:1 |
| `--orange` (logo) | `#F07721` | Arrow motif, "New" tick, featured edge, Apply fill with ink text | ink on it 5.7:1 |
| `--orange-700` | `#B34E08` | Orange text/badges on white, deadline urgency | 5.2:1 on white |
| `--orange-50` | `#FDF0E4` | Featured row wash, warning panel bg | ink on it ~14:1 |
| `--green-700` | `#177245` | "Worldwide" eligibility badge text/icon | 6.0:1 on white |
| `--green-50` | `#E7F4EC` | Worldwide badge background | — |
| `--amber-700` | `#92580A` | "Region-restricted" badge text | ≥5:1 on `--amber-50` |
| `--amber-50` | `#FBF3DF` | Region-restricted badge background | — |
| `--red-700` | `#B42318` | Errors, expired/closed states only | 6.6:1 on white |
| `--red-50` | `#FDECEA` | Error panel background | — |

Colour budget: ~85% ink/paper/white, ~12% blue, ~3% orange. If orange
appears more than twice in one viewport (excluding the logo), remove some.
Green/amber are semantic (eligibility), never decorative.

Dark mode: **ship light-only for the rebuild.** The logo's white background,
the fresh-board trust goal and speed all argue against maintaining two
themes at launch. Remove/ignore the existing `.dark` tokens; revisit later
only with a transparent logo variant approved by Isaac.

### Token mapping for the code specialist

Keep the existing shadcn CSS-variable names in `src/index.css` and remap
values (HSL equivalents of the hexes above): `--background: paper`,
`--foreground: ink`, `--card/popover: white`, `--primary: blue-700`,
`--primary-foreground: white`, `--accent: orange` with
`--accent-foreground: ink` (never white on logo orange),
`--muted: blue-50`-family, `--muted-foreground: muted`,
`--border/input: border`, `--ring: blue` (logo blue, 2px + 2px offset),
`--destructive: red-700`, `--radius: 0.625rem` (10px; up from 6px — friendlier,
still professional). Add new tokens `--ink-2`, `--blue-50`, `--orange-700`,
`--orange-50`, `--green-*`, `--amber-*` and expose them in
`tailwind.config.ts`. Delete the warm `--rule` concept or remap it to
`--border`; one hairline colour site-wide.

## 3. Typography

No webfonts. Remove the Google Fonts links/preloads from `index.html` and
the Space Grotesk / DM Sans families from `tailwind.config.ts`.

```css
--font-sans: ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto,
  "Helvetica Neue", Arial, "Noto Sans", sans-serif;
--font-mono: ui-monospace, "SF Mono", "Cascadia Mono", Consolas, monospace;
```

One family for display and body (weight/size do the work); mono only for
small data labels (source ATS, timestamps, salary figures if aligned in a
table). Enable `font-variant-numeric: tabular-nums` on stats, counts,
salaries and timestamps so 15-minute refreshes don't jitter layout.

| Style | Size / line-height | Weight | Use |
|---|---|---|---|
| Display | clamp(2.25rem, 5vw, 3.5rem) / 1.05 | 800, −0.03em | Homepage H1 only |
| H1 | clamp(1.75rem, 3.5vw, 2.5rem) / 1.12 | 750, −0.02em | Page titles, job title |
| H2 | 1.375–1.625rem / 1.2 | 700, −0.015em | Section headings |
| H3 | 1.0625–1.125rem / 1.3 | 650 | Job row title, card titles |
| Body | 1rem / 1.6 | 400 | Default |
| Body-sm | 0.9375rem / 1.55 | 400 | Job description, FAQ answers |
| Meta | 0.8125rem / 1.45 | 500 | Company, location, time, badges |
| Eyebrow | 0.75rem / 1.4 | 700, +0.08em, uppercase | Section labels, in `--blue-700` |

Weights above 700 render as 700/800 depending on platform — acceptable.
Never use weight <400, never set body text below 13px, never justify text.

## 4. Layout system

- Container: max-width 1120px, padding 16px (mobile) / 24px (≥640px) /
  32px (≥1024px). Reading column (job detail body, blog, about, FAQ):
  max-width 720px.
- Spacing scale: 4/8/12/16/24/32/48/64/96. Section vertical padding:
  48px mobile, 72px desktop.
- Radius: 10px cards/panels, 8px buttons/inputs/chips, 999px badges/pills,
  12px hero search bar. Shadows: almost none — `0 1px 2px rgb(14 34 51 / .06)`
  on hover for interactive cards, `0 8px 24px rgb(14 34 51 / .12)` only for
  menus/sheets/dialogs. Borders do the separation work.
- Breakpoints (Tailwind defaults): sm 640, md 768, lg 1024, xl 1280.
  Design mobile-first; every layout below states its mobile form.
- Motion: 120–160ms ease-out for hover/accordion/sheet; no marquee, no
  parallax, no auto-playing anything. Honour `prefers-reduced-motion`.

## 5. Information architecture & navigation

Header (sticky, white, 1px bottom border, height 60px):

- Left: logo tile + "Eplicant". Centre/left nav (≥md): **Jobs** (`/`),
  **Categories** (`/remote-jobs`), **Companies** (`/companies`),
  **Blog** (`/blog`). Right: "Newsletter" text link (≥lg) and primary
  button **Post a job** (`/submit`, blue-700). The old Locations/Tools nav
  items move to the footer (country hubs remain reachable from homepage
  browse links + footer; `/tools` from footer + blog).
- Active nav item: `--ink` text + 3px orange underline segment (the arrow
  motif), others `--muted` → `--ink` on hover.
- Mobile (<md): logo, "Post a job" compact button, menu button opening a
  full-width sheet under the header with the four nav links at 48px rows,
  plus Newsletter, About, Contact. Close on route change; `aria-expanded`
  wired; focus returns to the menu button on close.
- A slim freshness strip may sit *inside* the homepage hero, not in the
  header (see §7). No site-wide announcement bar at launch.

Footer (ink `#0E2233` background, white/`#B9CCDD` text — the one dark band):

- Column 1: logo tile + one-line positioning + "Listings refresh every
  15 minutes from employers' own hiring systems." (only while true).
- Columns: Browse (Jobs, Categories, Companies, Jobs by country),
  Job seekers (Newsletter, Blog, Salary tools, FAQ), Employers
  (Post a job, Contact), Company (About, Terms, Privacy).
- Bottom row: © year Eplicant · "Apply on the employer's own site — Eplicant
  never asks for payment to apply." · last-updated timestamp if available.
- Footer link lists must not dump 100+ country links; top countries +
  "All countries →" to `/jobs/in`.

## 6. Core components

### 6.1 Eligibility badge (the signature component)

Every job, everywhere, carries exactly one eligibility label, derived only
from what the employer stated. Never infer "worldwide" from the word
"remote".

| State | Label (original wording) | Style |
|---|---|---|
| Employer states worldwide/global/anywhere | `Worldwide` + globe icon | green-700 on green-50 |
| Employer names regions (e.g. "EMEA", "Americas") | `Remote · EMEA` (verbatim region) | amber-700 on amber-50 |
| Employer names countries | `Remote · Germany` / `Remote · 3 countries` | amber-700 on amber-50 |
| Location says only "Remote" | `Remote · eligibility not stated` | muted on blue-50 |
| Hybrid/on-site slips through | Do not publish; if shown, label plainly and exclude from counts | red-50 |

Tooltip/`title` + job-detail explainer: "Eligibility is taken from the
employer's own listing. Always confirm on the application page before you
apply." This honesty is the brand: it is also what makes the worldwide
positioning credible rather than a slogan.

### 6.2 Job row (default list item — replaces card-grid-first)

Full-width row inside a white bordered list container; rows separated by
1px `--border`; whole row is one link; hover `--blue-50` wash; focus-visible
2px blue ring inset. Layout (desktop): 44px company logo tile · title block
· right meta column. Mobile: logo 40px, title wraps to 2 lines, meta wraps
under title; nothing truncates the title on mobile.

- Line 1: Job title (H3, ink; visited state `--ink-2`). "New" tick (orange
  dot + `New`, orange-700, 12px/700) if added <24h ago.
- Line 2 (meta): Company name (ink-2, 500) · eligibility badge · employment
  type (`Full-time`) · salary if stated (`$90k–$120k`, tabular, ink-2;
  never invent or estimate in the row).
- Right column (≥sm): relative time (`12m ago`, `3h ago`, `2d ago`) in
  muted; under it, source label in mono 11px muted (`via Greenhouse`).
  On mobile these join line 2 as `· 3h ago`.
- Featured/paid rows (future): `--orange-50` wash + 3px orange left edge +
  `Featured` pill (orange-700 on white, 1px orange border). No other
  visual shouting; featured never outranks freshness labelling.
- No description snippet in rows (keeps the list scannable); snippet lives
  on the detail page. Category tag shown only outside category pages, as a
  quiet text link under meta on ≥md.

### 6.3 Company logo tile

44×44 (40 mobile), radius 8px, white bg, 1px border, `object-contain`,
padding 4px. Fallback when no logo: initials (max 2) in blue-700 on blue-50,
600 weight — never a generic building icon, never the Eplicant logo.
Broken image → swap to initials fallback (no broken-image glyph, no layout
shift: fixed box).

### 6.4 Search & filter toolbar

Sticky under header on list pages (top offset 60px, paper bg, border-bottom
on scroll). Contains:

- Search input (full width mobile; flex-1 desktop): search icon, placeholder
  "Search title, company or keyword", clear (×) button when filled,
  `type="search"`, label for screen readers. Debounce 300ms; reflect query
  in URL (`?q=`) so results are shareable.
- Filter chips (horizontally scrollable row on mobile, no wrap-jank):
  `Worldwide only` (toggle, green when on), Category select, Employment
  type select, `Salary stated` toggle, `Added in last 7 days` toggle.
  Active chip: blue-700 bg, white text; inactive: white bg, border,
  ink-2 text. Each chip ≥36px tall (44px touch target via padding).
- Sort select: `Newest first` (default), `Closing soon` (only where a
  deadline exists). No relevance sort until search quality justifies it.
- Result count line above the list: "**128 jobs** · 41 worldwide · updated
  4 min ago" (tabular nums; hide any segment whose data is unavailable
  rather than showing 0 or "—").
- "Clear all filters" appears only when ≥1 filter/search is active.

### 6.5 Buttons & links

- Primary: blue-700 bg, white text, radius 8px, padding 10×18px, 15px/600;
  hover blue-800; active translateY(0) (no bounce); disabled 50% opacity.
- Apply (job detail only): orange bg, **ink** text, 16px/700, padding
  12×24px, external-link icon; hover `#E06A14` (darkened logo orange).
  Orange is reserved for Apply + Post-a-job is blue, so the two conversions
  never compete in the same viewport.
- Secondary: white bg, 1px border-strong, ink text; hover blue-50.
- Text links: blue-700, underline offset 2px on hover (always underlined
  inside prose). Touch targets ≥44px tall on mobile for nav/chips/buttons.

### 6.6 Trust & verification badges (original wording, honesty rules)

Allowed, because each is mechanically true of the pipeline:

- `Source checked` (shield-check icon, blue-700 on blue-50) — meaning: the
  listing was present in the employer's Greenhouse/Lever/Ashby/Breezy feed
  at last refresh. Tooltip: "We re-check employers' hiring feeds every
  15 minutes and remove roles that disappear."
- `Checked {HH:MM} UTC` / `Added {relative time}` — freshness, from data.
- `Apply on the employer's site` (external-link icon) next to every Apply
  button. Eplicant never collects applications or payment from seekers.
- `Salary stated by employer` — only when a salary range is present verbatim.
- `Worldwide — as stated by the employer` (detail page long form of the
  green badge).

Forbidden until literally true and auditable: "Verified employer",
"Hand-checked", "Scam-free", "Guaranteed remote", star ratings, employer
logos in a "trusted by" strip, seeker counts, testimonials. A fresh board
earns trust by showing its workings (source + timestamp), not adjectives.

Safety panel (job detail + FAQ): "Stay safe: a real employer will never ask
you to pay for equipment, training or an application. If a listing asks for
money or moves you to chat apps to 'interview', report it and walk away."
Plus a `Report this listing` mailto/link on every detail page.

### 6.7 Newsletter block

One component, three placements (homepage under hero or after first 10 jobs,
blog index, footer-adjacent band on category pages) + dedicated page (§8.8).

- Panel: blue-800 background, white text, radius 12px, padding 24–32px;
  orange used only for the submit button (ink text) — the single allowed
  orange-on-dark moment besides the logo tile.
- Heading (original): "New worldwide-remote jobs, once a week."
  Sub: "One email with the freshest roles you can apply to from anywhere.
  No spam, unsubscribe in one click."
- Email input + button inline ≥sm, stacked on mobile; inline validation;
  success state replaces the form ("You're in — first digest lands this
  week."), error state keeps the typed email and says what to fix.
  Never pre-tick consent boxes; state frequency plainly.
- Do not show subscriber counts until they are real and >1,000.

### 6.8 Pagination, skeletons, states

- Lists paginate 25/page with numbered pager (prev/next + windowed numbers,
  current page blue-700) and URL `?page=`; scroll to list top on change.
  Infinite scroll is rejected: it breaks footer access, sharing and SEO.
- Loading: skeleton rows matching row geometry (logo box, two text bars,
  meta bar), `aria-busy`, no spinners over content. Refresh-in-place (the
  15-minute cycle) must never blank an already-rendered list.
- Error: panel with plain explanation + Retry button; keep filters intact.
- Empty states: see §9 (fresh board) — a first-class design surface, not
  an afterthought.

## 7. Homepage (`/`)

Order top→bottom. The homepage is a working job list with a short hero, not
a marketing page with jobs attached.

1. **Hero** (white bg, bottom border; padding 40px mobile / 64px desktop):
   - Eyebrow: `WORLDWIDE-REMOTE JOBS, CHECKED EVERY 15 MINUTES`
     (blue-700; drop "every 15 minutes" if the pipeline cadence changes —
     copy must track reality).
   - H1 (original): "Remote jobs you can actually apply to — from anywhere."
     Optionally colour the word "anywhere" blue-700; no gradient text.
   - Sub (≤2 lines): "Eplicant collects live roles from employers' own
     hiring systems and labels every one by who can apply: worldwide,
     a named region, or a named country. No guesswork, no stale posts."
   - Search bar (large, radius 12px, 56px tall) with category quick-select
     on ≥md; submitting goes to the list below / `/?q=` filtered state.
   - Quick chips under search: `Worldwide only`, plus top categories that
     currently have ≥1 live job (from `homeInternalLinks.ts` data, filtered
     by live counts — never link to an empty category from the hero).
   - Freshness line (meta, muted, tabular): "{N} live jobs · {W} worldwide ·
     {C} companies · last checked {HH:MM} UTC". Segments with zero/unavailable
     data are omitted (fresh-board rule, §9). No hero image, no stock photo,
     no illustration — speed and clarity are the aesthetic.
2. **Latest jobs** (the list, §6.2/§6.4): heading "Latest jobs" + result
   count line + toolbar + 25 rows + pager. This is the page's centre of
   gravity; it starts within the first viewport on desktop.
3. **Browse by category**: grid of category tiles (2 cols mobile, 3 sm,
   4 lg): category name, live count ("{n} jobs · {w} worldwide"), arrow
   icon on hover. Only categories with ≥1 job render; if fewer than 4
   qualify, render a simple link list instead of a sad grid (§9).
4. **Browse by company**: horizontal strip/grid of company tiles (logo,
   name, "{n} open roles") for companies with the most live roles, linking
   to `/company/:slug`, + "All companies →". Omit entirely if <6 companies.
5. **How Eplicant works** (3 steps, original copy): "1. We watch employers'
   hiring systems — Greenhouse, Lever, Ashby and Breezy — and re-check
   every 15 minutes. 2. We label who can apply, exactly as the employer
   stated it. 3. You apply on the employer's own site. We never charge
   job seekers." Small icons (refresh, globe, external-link), ink on
   blue-50 tiles.
6. **Newsletter block** (§6.7).
7. **FAQ** (§8.9 content, accordion, first item open on desktop, all closed
   on mobile) + "More about Eplicant →" link.
8. **Browse links** (SEO/internal linking, from `homeInternalLinks.ts`):
   compact multi-column text links — categories, countries, popular
   searches — above the footer, muted 13px. Only links with live jobs
   (or evergreen pages) are shown to users; keep server/client parity.

## 8. Page specifications

### 8.1 Job list pages (shared template)

Used by `/` (latest), `/remote-jobs/:category`, `/jobs/in/:country`,
`/company/:slug` (variant §8.4) and search/filter states.

- Breadcrumb (Home / Categories / {Category}) in muted 13px.
- H1 + one-sentence intro that states scope and eligibility plainly, e.g.
  category: "Remote {category} jobs — worldwide roles first, region and
  country restrictions labelled on every listing."
- Toolbar (§6.4) with page-appropriate filters pre-applied and removable.
- Rows (§6.2), pager (§6.8). Worldwide-only toggle defaults **off** except
  on pages whose URL promises worldwide; the count line always shows how
  many of the results are worldwide so the toggle's value is obvious.
- Below the list: related browse links (sibling categories / countries),
  newsletter block (category/company pages), FAQ subset where it exists
  already in data (keep `remoteCategories.ts` content, restyled; trim any
  salary claims that the fresh dataset cannot support).

### 8.2 Job detail (`/job/:slug`)

- Breadcrumb: Home / {Category} / {Company}. Back link preserves list
  filters/page (existing `state.from` pattern — keep).
- Header card (white, border, radius 12px, padding 24px): company logo 56px,
  H1 job title, company name linking to `/company/:slug`, meta row
  (eligibility badge, employment type, category, salary if stated,
  `Added {relative}` · `via {ATS}`), `Source checked` badge (§6.6).
- Apply block: orange Apply button (§6.5) + "Apply on the employer's site"
  + deadline if stated ("Apply by {date}" in orange-700 only when ≤7 days
  away; otherwise muted). If the role has closed since indexing: replace
  Apply with a closed panel ("This role is no longer listed by the
  employer. It was last seen {date}.") + similar live jobs — never a dead
  Apply button, never a bare 404 for a previously-live slug.
- Body: employer description in 720px column, body-sm, sanitised HTML with
  styled h2/h3/lists/links; strip ATS boilerplate/EEO walls only where the
  pipeline already does so safely. Preserve the employer's wording —
  do not rewrite job descriptions.
- Sidebar (≥lg, sticky; stacks below header card on mobile): "At a glance"
  definition list (eligibility + explainer sentence, type, category,
  salary or "Not stated", posted, source, last checked), safety panel
  (§6.6), `Report this listing`, share links (copy link + X/LinkedIn/
  WhatsApp as text-icon buttons, no third-party widgets).
- Mobile sticky bottom bar: job title (1 line, truncated) + Apply button;
  appears after scrolling past the header card; respects safe-area inset;
  hidden when the closed panel shows.
- Below: "More roles like this" — up to 6 rows (same category, worldwide
  first, excluding self); newsletter block if no similar jobs exist.

### 8.3 Category index (`/remote-jobs`) and category page

- Index: H1 "Remote jobs by category", intro sentence, tile grid as §7.3
  for all categories with counts (zero-count categories listed at the end
  as plain muted text without links, or omitted — never linked empty pages
  presented as live). Reuse existing category taxonomy in
  `src/data/remoteCategories.ts`; do not invent new categories in design.
- Category page: job-list template (§8.1) + existing editorial sections
  (common roles, skills, applying tips, FAQ) restyled to the new type
  scale, placed *below* the job list. Salary section only with a stated
  sample size from live data ("Based on {n} live listings that state
  salary"); otherwise omit — fresh data cannot support invented bands.

### 8.4 Companies (`/companies`, `/company/:slug`) — new

- Index: H1 "Companies hiring remotely", search-by-name input, A–Z jump
  links (only letters with companies), grid/list of company tiles (logo,
  name, "{n} open roles · {w} worldwide", categories hired in). Sort by
  open-role count desc, then name. Paginate or letter-group; no fake
  "featured companies" until a paid product exists.
- Company page: header card (logo 64px, name H1, meta: open roles,
  worldwide count, hiring categories, "Listings via {ATS}"), then the
  company's live jobs as standard rows (worldwide first, then newest),
  then "Other companies hiring in {top category}". No invented company
  descriptions, founding years, HQ locations or headcounts — if the feed
  doesn't state it, the page doesn't either. Empty company (all roles
  closed): keep the page, show the closed/empty panel + similar companies;
  do not 404 a previously-indexed company.

### 8.5 Submit / post a job (`/submit`)

- Two-column ≥lg: form (left, 640px) + "What happens next" panel (right,
  blue-50): original copy — who it's for (fully remote roles only),
  eligibility labelling requirement, review/refresh behaviour, price
  stated plainly (free while it is free; if pricing changes, the panel —
  not fine print — carries it).
- Form fields (labels always visible, never placeholder-as-label):
  job title, company, eligibility select (`Worldwide` / `Named regions` /
  `Named countries`) with conditional region/country text field,
  category select (existing taxonomy), employment type, salary range
  (optional, with currency), apply URL, description (textarea + plain
  formatting hint), submitter email (labelled "Only used to manage your
  listing — never shown publicly").
- Inline validation on blur + on submit; error summary at top linking to
  fields; success state: confirmation panel with the listing URL and what
  happens next, not a toast alone. Spam protection invisible to humans
  where possible; any challenge must be keyboard/screen-reader usable.
- The eligibility select is mandatory: a submitted job without stated
  eligibility is labelled `Remote · eligibility not stated`, and the form
  says so — nudging employers to state it is a feature.

### 8.6 Blog (`/blog`, `/blog/:slug`)

- Index: H1 "Remote work, explained" (or keep existing title), search +
  category chips (existing behaviour, restyled), featured article card
  (only if genuinely editorially chosen), then article rows/cards: title,
  excerpt ≤2 lines, date, reading time, category pill. Covers: use only
  real article images; if none, a blue-50 panel with the category name —
  no stock-photo filler, no AI imagery requirement.
- Article: 720px column, H1, meta line (date · reading time · category),
  body with prose styling in the new palette, table of contents for
  >1,500-word pieces (≥lg sidebar), end-of-article newsletter block +
  "Latest worldwide jobs" mini-list (3 rows) to connect content to board.
- Guides (`/guides/:slug`) reuse the article template.

### 8.7 Newsletter page (`/newsletter`)

- Centred 640px column: H1 "The Eplicant weekly digest", what it contains
  (3 bullets: newest worldwide roles, roles closing soon, one practical
  tip), sample-format preview rendered as a styled mock email panel using
  *real current jobs* (labelled "This week's would include:") or omitted
  if the board is too fresh — never fabricated sample jobs.
- Signup form (§6.7 behaviour), frequency + unsubscribe promise, privacy
  link. Success/error states inline. No countdowns, no exit-intent modals.

### 8.8 About (`/about`) and FAQ

- About (720px): H1 "About Eplicant"; sections — What Eplicant is;
  How listings get here (the four ATS sources + 15-minute refresh, in
  plain language); How eligibility labels work (the §6.1 table, rendered
  for users); What Eplicant is not (not an agency, never charges seekers,
  doesn't collect applications); Contact CTA. Written in first person
  plural, concrete, no mission-statement fog, no team photos/stock.
  Any number on this page must be live-derived or omitted.
- FAQ: homepage accordion (§7.7) + full set reachable from footer
  (`/about#faq` anchor is acceptable; a dedicated `/faq` only if content
  outgrows the anchor). Original Q&A set:
  1. "What does 'worldwide' mean on Eplicant?" — employer stated the role
     is open globally; region/country limits are labelled instead.
  2. "Where do the jobs come from?" — employers' Greenhouse/Lever/Ashby/
     Breezy feeds, re-checked every 15 minutes; closed roles are removed.
  3. "Do I apply through Eplicant?" — no; Apply goes to the employer's own
     site; Eplicant never asks seekers for payment.
  4. "Why does a job say 'eligibility not stated'?" — the employer wrote
     only "remote"; check the application page before investing time.
  5. "How fresh are listings?" — added when first seen, timestamped,
     removed when they vanish from the source feed.
  6. "Can I post a job?" — yes, fully remote roles only, link to `/submit`.
  7. "I found a suspicious listing — what do I do?" — report link, safety
     guidance (§6.6).
  Keep FAQ copy in a data file (existing `homeFaqs.ts` pattern) so the SEO
  renderer and React stay in sync; rewrite the answers to the above —
  the current "updated daily / established employers" wording is retired.

### 8.9 Utility pages

Contact, Terms, Privacy, Tools, country index (`/jobs/in`) and country
pages (`/jobs/in/:country`): same container/type system, 720px prose for
legal/contact, job-list template for country pages with eligibility
honesty ("Roles open to candidates in {country}, plus worldwide roles" —
only if the data query truly does that). 404: plain panel, search box,
links to Jobs/Categories/Companies; no joke illustration.

## 9. Fresh-board & empty-state design (launch-critical)

The board starts empty and fills from today's feeds. Design for dignity at
every count:

- **Zero jobs (pre-first-sync / outage):** hero stays; list area shows a
  panel: "First listings are on their way. Eplicant re-checks employers'
  hiring systems every 15 minutes — new roles will appear here as they're
  found." + newsletter signup + "Post a job" secondary button. No fake
  skeleton that never resolves; if loading exceeds ~10s, show this panel
  with a Retry.
- **Few jobs (1–24):** show them all proudly as "Latest jobs"; hide
  pagination, hide category/company browse sections below their thresholds
  (§7.3/§7.4), hide any stat segment that is 0, and never pad with
  expired, scraped-elsewhere or invented listings.
- **Filtered to zero:** "No jobs match those filters yet." + which filters
  are active + `Clear filters` + suggestion chips (e.g. remove
  "Worldwide only" if that alone empties the list, showing the count it
  would reveal: "Show {n} region-restricted roles instead").
- **Search with no match:** echo the query, offer category browse +
  newsletter ("Get emailed when {query} roles appear" only if alerts
  actually exist — otherwise plain digest signup).
- **Counts honesty:** every number on the site is live-derived, tabular,
  and omitted when zero/unavailable. No rounded-up marketing numbers
  ("10,000+ jobs"), no "join thousands of seekers", no employer logo wall.
- **Timestamps over adjectives:** freshness is shown as "last checked
  {time} UTC" / "added {n} min ago", which reads as confidence even at
  small scale — the 15-minute cadence is the launch story.

## 10. Mobile rules

- Single column; container padding 16px; hero H1 clamp handles size;
  search bar full-width with the button inside/below (≥48px tall).
- Job rows: logo 40px, title wraps (never 1-line truncate), meta wraps,
  eligibility badge never squeezed off-screen — it may drop to its own
  line. Whole row tappable; no hover-dependent information anywhere.
- Filters: chips in a horizontally scrollable row with fade edge; selects
  open native/full-screen sheet patterns (Radix select is fine); toolbar
  sticky under the 60px header without covering content on scroll-up.
- Sticky Apply bar on job detail (§8.2); sticky header condenses (no
  shrink animation) and never exceeds 60px.
- Tables (salary/at-a-glance) become stacked definition lists <sm.
- No horizontal page scroll at 320px; tap targets ≥44×44px; inputs
  font-size ≥16px to prevent iOS zoom; `inputmode="email"`/`type="search"`
  set appropriately.
- Test widths: 320, 375, 768, 1024, 1280. Also test with long German-style
  job titles, missing logos, missing salary, and 3-country eligibility.

## 11. Accessibility & performance requirements

- WCAG 2.2 AA: palette contrast as tabled in §2; focus-visible ring
  (2px `--blue`, 2px offset) on every interactive element; skip-to-content
  link; landmarks (header/nav/main/footer); one H1 per page; accordion and
  menu keyboard-operable with correct ARIA; badges convey meaning in text,
  never colour alone; `prefers-reduced-motion` respected.
- Relative times get `<time datetime>` with the absolute time in `title`.
- Performance: no webfonts, no hero image, logo derivatives (§1), company
  logos lazy-loaded with fixed boxes, route-level code splitting kept.
  Target: LCP <2.0s on mid-tier Android/4G for `/` and `/job/:slug`.
- SEO parity: server/edge-rendered HTML must match React content for
  headings, job rows, FAQ and browse links (existing `homeInternalLinks.ts`
  + data-file pattern); JobPosting structured data only with fields the
  employer actually stated (no invented salary/location).

## 12. Implementation notes for the code specialist

1. Remap tokens in `src/index.css` + `tailwind.config.ts` (§2); delete
   Google Fonts from `index.html`; set font stacks (§3). Light-only:
   remove `dark:` variants as pages are touched; do not ship a theme toggle.
2. Replace card-grid-first listing with the row list (§6.2) as the default
   everywhere; retire `JobCard`/`JobListItem`/`ViewToggle` grid mode unless
   a page proves it needs tiles (category/company tiles are not job cards).
3. New components: `EligibilityBadge`, `JobRow`, `FreshnessLine`,
   `SourceBadge`, `CategoryTile`, `CompanyTile`, `EmptyState`,
   `SafetyPanel`, `StickyApplyBar`. Reuse shadcn accordion/select/sheet/
   skeleton and lucide icons (globe, map-pin, clock, shield-check,
   external-link, refresh-cw, search, arrow-up-right) — no new icon set,
   no new UI library.
4. Data dependencies to confirm with the automation specialist (design
   assumes, does not guarantee): per-job `source` (ATS name), first-seen
   timestamp, last-checked timestamp, eligibility scope
   (worldwide/regions/countries/unstated) parsed from employer location,
   company slug + logo, salary verbatim, deadline if stated, closed-at
   timestamp for the closed-job panel. Where a field is absent, the UI
   omits its segment (§9) — build every component to degrade that way.
5. Keep URLs, `state.from` back-navigation, pagination-in-URL and the
   `homeInternalLinks.ts` house rule. Add `/companies` + `/company/:slug`
   to the route registry (`src/lib/routes.ts`) and sitemap.
6. Rewrite user-facing copy to §7/§8 originals; retire "updated daily",
   "established employers" and any unverifiable claim wherever it appears
   (including `homeFaqs.ts`, route descriptions in `routes.ts`, footer
   badges). Route `<title>`/meta should say "worldwide-remote" only where
   the page truly filters/labels eligibility.

## 13. Acceptance checklist (design QA)

- [ ] Logo on white tile everywhere; no recoloured/stretched mark; header
      and footer correct at 320px.
- [ ] Palette tokens match §2; orange ≤2 uses per viewport (excl. logo);
      no warm paper/green/rust remains; no webfont requests in network tab.
- [ ] Every job row/detail shows exactly one eligibility badge; worldwide
      only where employer-stated; source + freshness shown or omitted
      cleanly when data is missing.
- [ ] Homepage order per §7; list starts in first desktop viewport;
      browse sections hide below thresholds; zero-state panel correct.
- [ ] Job detail: apply/closed states, sticky mobile bar, safety panel,
      report link, similar jobs; no dead Apply buttons.
- [ ] Companies index/detail exist; no invented company facts.
- [ ] Submit form: mandatory eligibility, visible labels, error summary,
      success panel with URL.
- [ ] Newsletter: inline success/error, no fake counts, works stacked.
- [ ] FAQ/About copy matches §8.8 honesty rules; forbidden badge wording
      (§6.6) absent site-wide (grep: "verified employer", "hand-checked",
      "scam-free", "guaranteed").
- [ ] Keyboard-only pass: nav, chips, accordion, pager, forms; visible
      focus everywhere; 320px no horizontal scroll; reduced-motion ok.
- [ ] Counts/timestamps live-derived and tabular; nothing shows "0 jobs"
      or "—" as a stat.
