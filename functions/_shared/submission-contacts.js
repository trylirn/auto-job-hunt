// Optional founder/HR contacts supplied with a job submission.
// Stored for review before any member-facing display; never required.
const clean = (v, max) => String(v ?? "").trim().slice(0, max);
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export function normalizeSubmissionContacts(input) {
  const contacts = [];
  for (const role of ["founder", "hr"]) {
    const raw = input?.[role] ?? {};
    const c = {
      role,
      name: clean(raw.name, 120),
      title: clean(raw.title, 120),
      email: clean(raw.email, 255).toLowerCase(),
      linkedin_url: clean(raw.linkedin_url, 500),
    };
    if (!c.name && !c.title && !c.email && !c.linkedin_url) continue;
    if (c.email && !EMAIL.test(c.email)) return { error: `Enter a valid ${role} contact email or leave it blank` };
    if (c.linkedin_url) {
      let u;
      try { u = new URL(c.linkedin_url); } catch { return { error: `Enter a valid ${role} LinkedIn URL or leave it blank` }; }
      if (u.protocol !== "https:" || !/(^|\.)linkedin\.com$/i.test(u.hostname)) {
        return { error: `${role} LinkedIn must be an https://linkedin.com URL` };
      }
      c.linkedin_url = u.toString();
    }
    contacts.push({
      ...c,
      name: c.name || null, title: c.title || null,
      email: c.email || null, linkedin_url: c.linkedin_url || null,
    });
  }
  return { contacts };
}

export async function storeSubmissionContacts(env, jobId, company, contacts) {
  if (!contacts.length) return 0;
  // Self-heal until migration 0014 is formally applied to production D1.
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS job_submission_contacts(
    id TEXT PRIMARY KEY, job_id TEXT NOT NULL, company TEXT NOT NULL,
    role TEXT NOT NULL CHECK(role IN ('founder','hr')),
    name TEXT, title TEXT, email TEXT, linkedin_url TEXT,
    status TEXT NOT NULL DEFAULT 'pending_review',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)`).run();
  for (const c of contacts) {
    await env.DB.prepare(`INSERT INTO job_submission_contacts(id,job_id,company,role,name,title,email,linkedin_url)
      VALUES(?,?,?,?,?,?,?,?)`)
      .bind(crypto.randomUUID(), jobId, company, c.role, c.name, c.title, c.email, c.linkedin_url).run();
  }
  return contacts.length;
}
