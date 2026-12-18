// Public, no-key ATS adapters added in Phase 1 scale-up:
// SmartRecruiters, Workable, Recruitee, Personio, Teamtailor.
// Each fetcher takes (board, deps) where deps = { timedFetch, htmlToText,
// strOrNull, isoOrNull, logo } from worker/src/index.js and returns
// normalized jobs in the same shape as the Greenhouse/Lever/Ashby/Breezy
// fetchers. Remote/eligibility gating stays in index.js (unchanged).

function base(board, deps, j) {
  return {
    category: "jobs",
    listing_type: "job",
    company: board.name,
    company_logo: deps.logo(board.slug),
    source: board.source,
    salary: null,
    tags: null,
    job_type: null,
    ...j,
  };
}

async function getJson(deps, url) {
  const res = await deps.timedFetch(url, { headers: { Accept: "application/json" } });
  if (!res.ok) return { status: res.status, data: null };
  try { return { status: res.status, data: await res.json() }; }
  catch { return { status: res.status, data: null }; }
}

// SmartRecruiters: list endpoint has location.remote/hybrid but no
// description; detail endpoint carries jobAd sections. Only fetch details
// for remote-flagged postings (bounded), since non-remote never publishes.
export async function fetchSmartRecruitersBoard(board, deps) {
  const jobs = [];
  let offset = 0;
  for (let page = 0; page < 3; page++) {
    const { data } = await getJson(deps,
      `https://api.smartrecruiters.com/v1/companies/${encodeURIComponent(board.slug)}/postings?limit=100&offset=${offset}`);
    const content = data?.content || [];
    if (!content.length) break;
    jobs.push(...content);
    offset += content.length;
    if (offset >= (data.totalFound ?? 0)) break;
  }
  const byRef = new Map();
  for (const j of jobs) {
    const key = j.refNumber || j.id;
    const prev = byRef.get(key);
    if (!prev || j.language?.code === "en" || j.defaultJobAd) byRef.set(key, j);
  }
  const remote = [...byRef.values()].filter((j) => j.location?.remote === true && j.location?.hybrid !== true).slice(0, 50);
  const out = [];
  for (const j of remote) {
    let description = null;
    const { data: detail } = await getJson(deps,
      `https://api.smartrecruiters.com/v1/companies/${encodeURIComponent(board.slug)}/postings/${encodeURIComponent(j.id)}`);
    const sections = detail?.jobAd?.sections || {};
    const html = [sections.jobDescription?.text, sections.qualifications?.text, sections.additionalInformation?.text]
      .filter(Boolean).join("\n");
    if (html) description = deps.htmlToText(html);
    const loc = j.location || {};
    out.push(base(board, deps, {
      title: j.name || "Untitled",
      company: j.company?.name || board.name,
      location: deps.strOrNull(loc.fullLocation) || "Remote",
      job_type: deps.strOrNull(j.typeOfEmployment?.label),
      description,
      url: detail?.applyUrl || detail?.postingUrl ||
        `https://jobs.smartrecruiters.com/${encodeURIComponent(board.slug)}/${encodeURIComponent(j.id)}`,
      external_id: `${board.slug}-${j.id}`,
      posted_at: deps.isoOrNull(j.releasedDate),
      tags: j.department?.label ? [String(j.department.label)] : null,
      is_remote: true,
      workplace_type: loc.hybrid ? "hybrid" : "remote",
    }));
  }
  return out;
}

// Workable widget API: details=true includes description + telecommuting.
export async function fetchWorkableBoard(board, deps) {
  const { data } = await getJson(deps,
    `https://apply.workable.com/api/v1/widget/accounts/${encodeURIComponent(board.slug)}?details=true`);
  if (!Array.isArray(data?.jobs)) return [];
  return data.jobs.filter((j) => j && (j.shortcode || j.id)).map((j) => {
    const loc = [j.city, j.state, j.country].filter(Boolean).join(", ");
    const remote = j.telecommuting === true || /remote/i.test(j.workplace || "");
    return base(board, deps, {
      title: j.title || "Untitled",
      company: data.name || board.name,
      location: remote && !loc ? "Remote" : loc || "Remote",
      job_type: deps.strOrNull(j.employment_type),
      description: j.description ? deps.htmlToText(j.description) : null,
      url: j.url || j.application_url || `https://apply.workable.com/${board.slug}/j/${j.shortcode}/`,
      external_id: `${board.slug}-${j.shortcode || j.id}`,
      posted_at: deps.isoOrNull(j.published_on || j.created_at),
      tags: j.department ? [String(j.department)] : null,
      is_remote: remote,
      workplace_type: deps.strOrNull(j.workplace),
    });
  });
}

// Recruitee public offers API.
export async function fetchRecruiteeBoard(board, deps) {
  const { data } = await getJson(deps, `https://${board.slug}.recruitee.com/api/offers/`);
  if (!Array.isArray(data?.offers)) return [];
  return data.offers.filter((j) => j && j.id).map((j) => {
    const loc = deps.strOrNull(j.location) || [j.city, j.country].filter(Boolean).join(", ");
    const html = [j.description, j.requirements].filter(Boolean).join("\n");
    return base(board, deps, {
      title: j.title || "Untitled",
      company: j.company_name || board.name,
      location: j.remote && !loc ? "Remote" : loc || "Remote",
      job_type: deps.strOrNull(j.employment_type_code),
      description: html ? deps.htmlToText(html) : null,
      url: j.careers_url || j.careers_apply_url || `https://${board.slug}.recruitee.com/o/${j.slug}`,
      external_id: `${board.slug}-${j.id}`,
      posted_at: deps.isoOrNull(j.published_at || j.created_at),
      tags: j.department ? [String(j.department)] : null,
      is_remote: j.remote === true,
      workplace_type: j.hybrid ? "hybrid" : j.on_site ? "on-site" : j.remote ? "remote" : null,
    });
  });
}

function xmlField(block, tag) {
  const m = block.match(new RegExp(`<${tag}>(?:<!\\[CDATA\\[)?([\\s\\S]*?)(?:\\]\\]>)?</${tag}>`));
  return m ? m[1].trim() : null;
}

// Personio public XML feed (.com or .de host stored on the board).
export async function fetchPersonioBoard(board, deps) {
  const hosts = board.host ? [board.host] : [`${board.slug}.jobs.personio.com`, `${board.slug}.jobs.personio.de`];
  for (const host of hosts) {
    const res = await deps.timedFetch(`https://${host}/xml?language=en`);
    if (!res.ok) continue;
    const text = await res.text();
    const positions = text.match(/<position>[\s\S]*?<\/position>/g) || [];
    if (!positions.length && !/<workzag-jobs|<positions/.test(text)) continue;
    return positions.map((block) => {
      const id = xmlField(block, "id");
      const office = xmlField(block, "office");
      const descParts = [...block.matchAll(/<jobDescription>[\s\S]*?<value>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/value>[\s\S]*?<\/jobDescription>/g)]
        .map((m) => m[1]);
      const remote = /remote|home\s*office|work from home/i.test(`${office || ""} ${xmlField(block, "schedule") || ""}`);
      return base(board, deps, {
        title: xmlField(block, "name") || "Untitled",
        company: xmlField(block, "subcompany") || board.name,
        location: office || "Remote",
        job_type: xmlField(block, "employmentType"),
        description: descParts.length ? deps.htmlToText(descParts.join("\n")) : null,
        url: `https://${host}/job/${encodeURIComponent(id || "")}?language=en`,
        external_id: `${board.slug}-${id}`,
        posted_at: deps.isoOrNull(xmlField(block, "createdAt")),
        tags: xmlField(block, "department") ? [xmlField(block, "department")] : null,
        is_remote: remote,
        workplace_type: remote ? "remote" : null,
      });
    }).filter((j) => j.external_id && !j.external_id.endsWith("-null"));
  }
  return [];
}

// Teamtailor public JSON Feed (structured JobPosting data), RSS fallback.
export async function fetchTeamtailorBoard(board, deps) {
  const { data } = await getJson(deps, `https://${board.slug}.teamtailor.com/jobs.json`);
  if (Array.isArray(data?.items)) {
    return data.items.map((item) => {
      const jp = item._jobposting || {};
      const addr = jp.jobLocation?.[0]?.address || {};
      const remote = jp.jobLocationType === "TELECOMMUTE";
      const eligibility = jp.applicantLocationRequirements?.name;
      const loc = remote
        ? (eligibility ? `Remote (${eligibility})` : "Remote")
        : [addr.addressLocality, addr.addressCountry].filter(Boolean).join(", ") || "See posting";
      const salary = jp.baseSalary?.value?.value
        ? `${jp.baseSalary.currency || ""} ${jp.baseSalary.value.value} ${jp.baseSalary.value.unitText || ""}`.trim()
        : null;
      return base(board, deps, {
        title: item.title || "Untitled",
        company: jp.hiringOrganization?.name || data.title || board.name,
        location: loc,
        job_type: deps.strOrNull(jp.employmentType),
        description: item.content_html ? deps.htmlToText(item.content_html) : null,
        url: item.url,
        external_id: `${board.slug}-${jp.identifier?.value || item.id}`,
        posted_at: deps.isoOrNull(item.date_published || jp.datePosted),
        salary,
        is_remote: remote,
        workplace_type: remote ? "remote" : null,
      });
    }).filter((j) => j.url);
  }
  const res = await deps.timedFetch(`https://${board.slug}.teamtailor.com/jobs.rss`);
  if (!res.ok) return [];
  const text = await res.text();
  const items = text.match(/<item>[\s\S]*?<\/item>/g) || [];
  return items.map((block) => {
    const link = xmlField(block, "link");
    const guid = xmlField(block, "guid") || link || "";
    const descHtml = xmlField(block, "description") || "";
    const description = descHtml ? deps.htmlToText(descHtml) : null;
    const remote = /\bremote\b/i.test(`${xmlField(block, "title") || ""} ${description || ""}`);
    return base(board, deps, {
      title: xmlField(block, "title") || "Untitled",
      location: remote ? "Remote" : "See posting",
      description,
      url: link,
      external_id: `${board.slug}-${guid.split("/").filter(Boolean).pop() || guid}`,
      posted_at: deps.isoOrNull(xmlField(block, "pubDate")),
      is_remote: remote,
      workplace_type: remote ? "remote" : null,
    });
  }).filter((j) => j.url);
}

export const NEW_ATS_FETCHERS = {
  smartrecruiters: fetchSmartRecruitersBoard,
  workable: fetchWorkableBoard,
  recruitee: fetchRecruiteeBoard,
  personio: fetchPersonioBoard,
  teamtailor: fetchTeamtailorBoard,
};
