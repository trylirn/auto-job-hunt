// Plunk (useplunk.com, self-hosted) newsletter integration.
//
// The browser never talks to Plunk and never sees the secret key: the
// subscribe form posts to /api/newsletter/subscribe on eplicant.com and
// this module upserts the contact server-side with the project's secret
// key (sk_*). Plunk docs: POST /contacts creates or updates by email and
// `subscribed` must be explicit (it defaults to false on that endpoint);
// marketing campaigns are only delivered to subscribed contacts and
// Plunk's marketing templates append a hosted one-click unsubscribe
// footer ({{unsubscribeUrl}} / {{manageUrl}}), which flips `subscribed`
// to false. Self-hosted instances expose the same API on their own
// API_DOMAIN, so PLUNK_API_URL points there, not at useplunk.com.

export function normalizeEmail(value) {
  const email = String(value || '').trim().toLowerCase();
  if (email.length < 3 || email.length > 254) return null;
  // Deliberately conservative: one @, dotted domain, no spaces/controls.
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return null;
  return email;
}

export function plunkConfig(env = {}) {
  const apiUrl = String(env.PLUNK_API_URL || '').trim().replace(/\/+$/, '').replace(/\/v1$/i, ''); // contacts/segments are root routes; only send/track are /v1
  const secretKey = String(env.PLUNK_SECRET_KEY || env.PLUNK_API_KEY || '').trim();
  const segmentId = String(env.PLUNK_SEGMENT_ID || '').trim() || null;
  let validUrl = false;
  try { validUrl = new URL(apiUrl).protocol === 'https:'; } catch { validUrl = false; }
  return {
    apiUrl: validUrl ? apiUrl : '',
    secretKey,
    segmentId,
    // A public (pk_*) key cannot call /contacts; refuse to pretend it can.
    configured: Boolean(validUrl && secretKey && !secretKey.startsWith('pk_')),
  };
}

async function plunkRequest(config, path, body, fetchImpl) {
  const res = await fetchImpl(`${config.apiUrl}${path}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${config.secretKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(`Plunk request failed (${res.status})`);
    err.status = res.status;
    err.code = data?.code || data?.error?.code || null;
    throw err;
  }
  return data;
}

/**
 * Upsert one newsletter contact in Plunk. Returns
 * { configured, synced, contactId, isNew } and never throws for a
 * missing configuration (the caller queues the signup in D1 instead,
 * so no subscriber is lost while the self-hosted instance is pending).
 */
export async function subscribeToPlunk(env, { email, source, page, subscribed = true, consentAt } = {}, fetchImpl = fetch) {
  const config = plunkConfig(env);
  if (!config.configured) return { configured: false, synced: false, contactId: null, isNew: null };
  const data = {
    source: String(source || 'eplicant-newsletter').slice(0, 80),
    signup_page: String(page || '/newsletter').slice(0, 200),
  };
  if (consentAt) data.consent_at = consentAt;
  const contact = await plunkRequest(config, '/contacts', { email, subscribed, data }, fetchImpl);
  if (config.segmentId && subscribed) {
    await plunkRequest(config, `/segments/${encodeURIComponent(config.segmentId)}/members`,
      { emails: [email], createMissing: true, subscribed: true }, fetchImpl);
  }
  return {
    configured: true,
    synced: true,
    contactId: contact?.id || contact?.data?.id || null,
    isNew: contact?._meta?.isNew ?? null,
  };
}

// Minimal RFC-4180-style CSV reader (quoted fields, embedded commas and
// newlines) — enough for a subscriber export without a dependency.
export function parseCsv(text) {
  const rows = [];
  let row = [], field = '', quoted = false;
  const src = String(text || '').replace(/^\uFEFF/, '');
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"') {
        if (src[i + 1] === '"') { field += '"'; i++; } else quoted = false;
      } else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i + 1] === '\n') i++;
      row.push(field); field = '';
      if (row.some((v) => v.trim() !== '')) rows.push(row);
      row = [];
    } else field += c;
  }
  row.push(field);
  if (row.some((v) => v.trim() !== '')) rows.push(row);
  return rows;
}

const TRUTHY = new Set(['true', '1', 'yes', 'y', 'subscribed', 'active']);
const FALSY = new Set(['false', '0', 'no', 'n', 'unsubscribed', 'inactive', 'bounced', 'complained']);

/**
 * Parse an existing-subscriber export. Accepts a header row with an
 * `email` column (any position) plus optional subscribed/status, source
 * and created/consent columns, or a bare one-email-per-line list.
 * Unsubscribed/bounced rows stay unsubscribed — importing must never
 * resurrect someone who opted out. Returns deduped contacts + counts.
 */
export function parseSubscriberCsv(text) {
  const rows = parseCsv(text);
  if (!rows.length) return { contacts: [], invalid: 0, duplicates: 0 };
  const header = rows[0].map((h) => h.trim().toLowerCase());
  const hasHeader = header.includes('email') || header.includes('email_address');
  const idx = (names) => header.findIndex((h) => names.includes(h));
  const emailIdx = hasHeader ? Math.max(idx(['email']), idx(['email_address'])) : 0;
  const subIdx = hasHeader ? idx(['subscribed', 'status', 'subscription_status']) : -1;
  const sourceIdx = hasHeader ? idx(['source', 'signup_source']) : -1;
  const dateIdx = hasHeader ? idx(['consent_at', 'created_at', 'subscribed_at', 'date', 'timestamp']) : -1;
  const byEmail = new Map();
  let invalid = 0, duplicates = 0;
  for (const row of hasHeader ? rows.slice(1) : rows) {
    const email = normalizeEmail(row[emailIdx]);
    if (!email) { invalid++; continue; }
    let subscribed = true;
    if (subIdx >= 0) {
      const v = String(row[subIdx] || '').trim().toLowerCase();
      if (FALSY.has(v)) subscribed = false;
      else if (v && !TRUTHY.has(v)) subscribed = false; // unknown status: do not mail
    }
    const existing = byEmail.get(email);
    if (existing) {
      duplicates++;
      // An opt-out anywhere in the export wins over an opt-in.
      existing.subscribed = existing.subscribed && subscribed;
      continue;
    }
    byEmail.set(email, {
      email,
      subscribed,
      source: sourceIdx >= 0 && row[sourceIdx]?.trim() ? row[sourceIdx].trim().slice(0, 80) : 'imported-existing-subscribers',
      consentAt: dateIdx >= 0 && row[dateIdx]?.trim() ? row[dateIdx].trim() : null,
    });
  }
  return { contacts: [...byEmail.values()], invalid, duplicates };
}
