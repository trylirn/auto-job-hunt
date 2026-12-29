// Buffer -> LinkedIn auto-posting for Eplicant.
//
// Port of supabase/functions/post-to-buffer to the Cloudflare Worker + D1.
// Every 40 minutes (crons in wrangler.toml; Isaac 2026-12-29, was 30) the
// newest live, never-posted
// job is published immediately (mode: shareNow) to Isaac's existing Buffer
// LinkedIn channel. One job per run, matching the old MAX_PER_RUN = 1.
//
// Buffer API (developers.buffer.com, checked 2026-12-15): GraphQL POST to
// https://api.buffer.com with `Authorization: Bearer <token>`; createPost
// requires text, channelId, schedulingType and mode. The token comes only
// from the BUFFER_ACCESS_TOKEN Worker secret — with no token configured
// this fails closed and posts nothing.

export const BUFFER_GRAPHQL_URL = "https://api.buffer.com";
// Isaac's existing Buffer LinkedIn channel (publish.buffer.com/channels/…).
// BUFFER_LINKEDIN_CHANNEL_ID secret/var overrides it if the channel changes.
export const BUFFER_LINKEDIN_CHANNEL_ID = "6a9985ca065799be467eb4f9";
export const BUFFER_PLATFORM = "linkedin";
const BUFFER_TIMEOUT_MS = 15000;

const CREATE_POST_MUTATION = `mutation CreatePost($input: CreatePostInput!) {
  createPost(input: $input) {
    __typename
    ... on PostActionSuccess { post { id status } }
    ... on MutationError { message }
  }
}`;

function tidy(v) {
  return String(v ?? "")
    .replace(/\s+/g, " ")
    .replace(/\s+([.,!?;:])/g, "$1")
    .trim();
}

// Isaac 2026-12-29: every LinkedIn post carries its exact key phrase as a
// hashtag, CamelCase with no spaces (e.g. "Senior Product Designer" ->
// #SeniorProductDesigner, plus #RemoteSeniorProductDesignerJob).
export function hashtag(v) {
  const tag = tidy(v)
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean)
    .map((w) => (w === w.toUpperCase() && w.length > 1 ? w : w[0].toUpperCase() + w.slice(1)))
    .join("");
  return tag ? `#${tag}` : null;
}

/**
 * LinkedIn post text: title/company/location, Eplicant job URL, hashtags.
 * Links carry UTM tags (Isaac, 2026-12-21: add click
 * tracking) so GA4 can attribute LinkedIn sessions per job:
 * utm_source=linkedin&utm_medium=social&utm_campaign=buffer_jobs
 * &utm_content=<job slug/id>; newsletter uses utm_campaign=buffer_newsletter.
 * No members-unlock line in LinkedIn posts (Isaac's standing rule).
 */
export function buildBufferMessage(job) {
  const content = encodeURIComponent(job.slug || job.id);
  const url =
    `https://eplicant.com/job/${job.slug || job.id}` +
    `?utm_source=linkedin&utm_medium=social&utm_campaign=buffer_jobs&utm_content=${content}`;
  const newsletterUrl =
    "https://eplicant.com/newsletter" +
    `?utm_source=linkedin&utm_medium=social&utm_campaign=buffer_newsletter&utm_content=${content}`;
  const title = tidy(job.title).replace(/[.\s]+$/, "");
  const company = tidy(job.company);
  const salary = tidy(job.salary);
  const location = tidy(job.location) || "Remote";
  const lines = [
    `${company} is on the lookout for a ${title}. Apply now!`,
    "",
    `🔗 Link: ${url}`,
    "",
  ];
  if (salary) lines.push(`💰 Salary: ${salary}`, "");
  lines.push(
    `📍 Location: ${location}`,
    "",
    "🧑‍💼 Share this with your network or tag someone who might benefit.",
    "",
    `📬 Subscribe to the Eplicant newsletter for weekly remote jobs: ${newsletterUrl}`,
    "",
    "👉 Follow Eplicant here on LinkedIn for verified opportunities.",
    "",
    [hashtag(title), hashtag(`Remote ${title} Job`), "#RemoteJobs", "#Hiring", hashtag(job.category)]
      .filter(Boolean)
      .filter((t, i, a) => a.indexOf(t) === i)
      .join(" ")
  );
  return lines.join("\n");
}

/**
 * Newest live job not yet sent to LinkedIn (Isaac 2026-12-29: NEW jobs,
 * not old jobs, one every 40 minutes).
 *
 * Freshness is judged on the effective date COALESCE(posted_at,
 * created_at): adapters with no reliable posting date leave posted_at
 * NULL, and those jobs were previously sorted last (SQLite puts NULLs
 * last on DESC) behind weeks-old dated jobs. Hard caps: ingested within
 * 7 days and, when a posting date is known, posted within 7 days and not
 * future-dated beyond clock skew — a newly discovered board's old
 * backlog can no longer surface. Within that, jobs effective within
 * 48 hours always win, newest first.
 *
 * Dedupe: pending/sent rows exclude the job; the same company+title sent
 * in the last 7 days also excludes duplicate variants. Failed attempts
 * retry, but only 3 times — previously one permanently failing job was
 * re-picked every run and blocked the whole queue (a cause of gaps).
 */
export const BUFFER_SELECTION_SQL = `SELECT j.id, j.title, j.company, j.location, j.category, j.slug,
              j.salary, j.created_at, j.posted_at
         FROM jobs j
         LEFT JOIN job_social_posts p
           ON p.job_id = j.id AND p.platform = ?
        WHERE j.archived_at IS NULL
          AND j.listing_type = 'job'
          AND (j.source IS NULL OR j.source <> 'seed')
          AND (j.apply_before_date IS NULL
               OR date(j.apply_before_date) >= date('now'))
          AND datetime(j.created_at) >= datetime('now', '-7 days')
          AND (j.posted_at IS NULL
               OR (datetime(j.posted_at) >= datetime('now', '-7 days')
                   AND datetime(j.posted_at) <= datetime('now', '+1 day')))
          AND (p.id IS NULL OR (p.status = 'failed' AND p.attempts < 3))
          AND NOT EXISTS (
            SELECT 1 FROM job_social_posts p2
            JOIN jobs j2 ON j2.id = p2.job_id
            WHERE p2.platform = ? AND p2.status = 'sent'
              AND datetime(p2.posted_at) >= datetime('now', '-7 days')
              AND lower(j2.company) = lower(j.company)
              AND lower(j2.title) = lower(j.title))
        ORDER BY
          CASE WHEN datetime(COALESCE(j.posted_at, j.created_at))
                    >= datetime('now', '-48 hours') THEN 0 ELSE 1 END,
          datetime(COALESCE(j.posted_at, j.created_at)) DESC,
          datetime(j.created_at) DESC
        LIMIT 1`;

async function nextUnpostedJob(db) {
  // D1 overload (503s seen 2026-12-29) must not silently eat a
  // 40-minute slot: retry the selection a few times with backoff.
  let lastError;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      return await db
        .prepare(BUFFER_SELECTION_SQL)
        .bind(BUFFER_PLATFORM, BUFFER_PLATFORM)
        .first();
    } catch (e) {
      lastError = e;
      if (attempt < 2) await new Promise((r) => setTimeout(r, 2000 * (attempt + 1)));
    }
  }
  throw lastError;
}

/**
 * Claim the job before calling Buffer so overlapping runs cannot double
 * post: insert a pending row, or flip a previous failed row back to
 * pending. Returns false when another run already claimed/sent it.
 */
async function claimJob(db, job, channelId) {
  const now = new Date().toISOString();
  const r = await db
    .prepare(
      `INSERT INTO job_social_posts
         (id, job_id, platform, channel_id, status, attempts, created_at, updated_at)
       VALUES (?, ?, ?, ?, 'pending', 1, ?, ?)
       ON CONFLICT(job_id, platform) DO UPDATE SET
         status = 'pending',
         channel_id = excluded.channel_id,
         error = NULL,
         attempts = job_social_posts.attempts + 1,
         updated_at = excluded.updated_at
       WHERE job_social_posts.status = 'failed'`
    )
    .bind(crypto.randomUUID(), job.id, BUFFER_PLATFORM, channelId, now, now)
    .run();
  return (r?.meta?.changes ?? 0) > 0;
}

async function recordResult(db, jobId, { ok, externalId = null, error = null }) {
  const now = new Date().toISOString();
  await db
    .prepare(
      `UPDATE job_social_posts
          SET status = ?, external_post_id = ?, error = ?,
              posted_at = ?, updated_at = ?
        WHERE job_id = ? AND platform = ?`
    )
    .bind(
      ok ? "sent" : "failed",
      externalId,
      error ? String(error).slice(0, 1000) : null,
      ok ? now : null,
      now,
      jobId,
      BUFFER_PLATFORM
    )
    .run();
}

async function publishToBuffer(token, channelId, text, fetchImpl) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), BUFFER_TIMEOUT_MS);
  let res;
  try {
    res = await fetchImpl(BUFFER_GRAPHQL_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        query: CREATE_POST_MUTATION,
        variables: {
          input: {
            channelId,
            text,
            schedulingType: "automatic",
            mode: "shareNow",
          },
        },
      }),
      signal: controller.signal,
    });
  } catch (e) {
    return { ok: false, error: `Buffer request failed: ${e?.message || e}` };
  } finally {
    clearTimeout(timeout);
  }

  const body = await res.json().catch(() => null);
  const result = body?.data?.createPost;
  if (res.ok && result?.post?.id) {
    return { ok: true, id: result.post.id, status: result.post.status ?? null };
  }
  const message =
    result?.message ||
    body?.errors?.map((e) => e?.message).filter(Boolean).join("; ") ||
    `HTTP ${res.status}`;
  return { ok: false, error: `Buffer createPost failed: ${message}` };
}

/**
 * Post the newest unposted job to Buffer/LinkedIn. Fail-closed: without
 * BUFFER_ACCESS_TOKEN nothing is claimed or posted (dry runs only preview).
 */
export async function postNextJobToBuffer(env, { dryRun = false, fetchImpl = fetch } = {}) {
  if (!env.DB) throw new Error("Database not configured");
  const channelId = env.BUFFER_LINKEDIN_CHANNEL_ID || BUFFER_LINKEDIN_CHANNEL_ID;
  const token = env.BUFFER_ACCESS_TOKEN;

  if (!dryRun && !token) {
    throw new Error(
      "BUFFER_ACCESS_TOKEN secret not configured — Buffer posting is disabled (fail-closed)"
    );
  }
  const job = await nextUnpostedJob(env.DB);
  if (!job) {
    return { success: true, task: "buffer", posted: 0, reason: "all_posted" };
  }
  const message = buildBufferMessage(job);

  if (dryRun) {
    return {
      success: true,
      task: "buffer",
      dry_run: true,
      channel_id: channelId,
      job: { id: job.id, title: job.title, company: job.company },
      preview: message,
    };
  }
  if (!(await claimJob(env.DB, job, channelId))) {
    return { success: true, task: "buffer", posted: 0, reason: "already_claimed" };
  }

  const out = await publishToBuffer(token, channelId, message, fetchImpl);
  await recordResult(env.DB, job.id, {
    ok: out.ok,
    externalId: out.id ?? null,
    error: out.error ?? null,
  });
  if (!out.ok) throw new Error(out.error);

  console.log(`Buffer LinkedIn: posted "${job.title}" at ${job.company} (${out.id})`);
  return {
    success: true,
    task: "buffer",
    posted: 1,
    channel_id: channelId,
    job: { id: job.id, title: job.title, company: job.company },
    buffer_post_id: out.id,
    buffer_status: out.status,
  };
}
