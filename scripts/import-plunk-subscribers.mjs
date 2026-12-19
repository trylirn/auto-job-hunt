#!/usr/bin/env node
// Import existing newsletter subscribers into self-hosted Plunk.
//
//   PLUNK_API_URL=https://plunk-api.eplicant.com \
//   PLUNK_SECRET_KEY=sk_... \
//   node scripts/import-plunk-subscribers.mjs subscribers.csv [--dry-run]
//
// CSV: header row with an `email` column; optional `subscribed`/`status`,
// `source` and `consent_at`/`created_at` columns. A bare one-email-per-line
// file also works. Rows marked unsubscribed/bounced are imported as
// unsubscribed so they are never mailed again. Upserts are idempotent
// (Plunk POST /contacts updates by email), so re-running is safe.
// Emails are never printed; only counts.
import { readFile } from 'node:fs/promises';
import { parseSubscriberCsv, plunkConfig, subscribeToPlunk } from '../functions/_shared/plunk-newsletter.js';

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const file = args.find((a) => !a.startsWith('--'));
if (!file) {
  console.error('Usage: node scripts/import-plunk-subscribers.mjs <subscribers.csv> [--dry-run]');
  process.exit(2);
}

const { contacts, invalid, duplicates } = parseSubscriberCsv(await readFile(file, 'utf8'));
const subscribed = contacts.filter((c) => c.subscribed).length;
console.log(`Parsed ${contacts.length} unique contacts (${subscribed} subscribed, ${contacts.length - subscribed} unsubscribed, ${invalid} invalid rows skipped, ${duplicates} duplicates merged).`);

if (dryRun) {
  console.log('Dry run: nothing sent to Plunk.');
  process.exit(0);
}
const config = plunkConfig(process.env);
if (!config.configured) {
  console.error('PLUNK_API_URL (https) and PLUNK_SECRET_KEY (sk_*) must be set. Nothing imported.');
  process.exit(2);
}

let synced = 0, failed = 0;
for (const contact of contacts) {
  try {
    await subscribeToPlunk(process.env, {
      email: contact.email,
      subscribed: contact.subscribed,
      source: contact.source,
      page: '/newsletter',
      consentAt: contact.consentAt,
    });
    synced++;
  } catch (err) {
    failed++;
    console.error(`Import failed for one contact (HTTP ${err.status || 'network'}${err.code ? `, ${err.code}` : ''}); continuing.`);
  }
  if ((synced + failed) % 100 === 0) console.log(`Progress: ${synced + failed}/${contacts.length}`);
  await new Promise((r) => setTimeout(r, 120)); // stay gentle on a small self-hosted box
}
console.log(`Done: ${synced} imported/updated, ${failed} failed.`);
process.exit(failed ? 1 : 0);
