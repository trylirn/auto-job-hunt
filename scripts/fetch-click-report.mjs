#!/usr/bin/env node
// Fetch->click measure (2026-12-29): ChatGPT-User fetches (Cloudflare AI
// Crawl Control) vs ChatGPT referral clicks (GA4 chatgpt.com).
// Usage: node scripts/fetch-click-report.mjs --fetches 763 --unsuccessful 136 --clicks 10 [--date 2026-12-29]
// Target: clicks/fetches > 3%. Fetches are a proxy, not impressions:
// one answer can fetch several pages; cached answers fetch none.
const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, arr) => {
  if (x.startsWith("--")) a.push([x.slice(2), arr[i + 1]]); return a;
}, []));
const fetches = Number(args.fetches), clicks = Number(args.clicks), bad = Number(args.unsuccessful || 0);
if (!fetches || Number.isNaN(clicks)) { console.error("need --fetches N --clicks N [--unsuccessful N]"); process.exit(1); }
const ratio = clicks / fetches * 100, badPct = bad / fetches * 100;
console.log(JSON.stringify({
  date: args.date || new Date().toISOString().slice(0, 10),
  chatgpt_user_fetches: fetches, unsuccessful: bad, unsuccessful_pct: +badPct.toFixed(1),
  chatgpt_referral_clicks: clicks, click_per_fetch_pct: +ratio.toFixed(2),
  target_pct: 3, verdict: ratio >= 3 ? "chosen" : "read but not chosen — titles/first lines",
}, null, 2));
