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
  for (let page = 0; page < 10; page++) {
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

// BambooHR hosted careers: list JSON has no description/date, detail JSON
// per job does. Detail-fetch bounded (remote-flagged/title-remote first);
// remote gating stays in index.js. isRemote is often null and locationType
// codes are unreliable, so never treat them as a veto.
export async function fetchBambooHrBoard(board, deps) {
  const { data } = await getJson(deps, `https://${board.slug}.bamboohr.com/careers/list`);
  if (!Array.isArray(data?.result)) return [];
  const remoteLikely = (j) =>
    j.isRemote === true || /remote/i.test(`${j.jobOpeningName || ""} ${j.location?.city || ""}`);
  const ordered = [...data.result].sort((a, b) => Number(remoteLikely(b)) - Number(remoteLikely(a)));
  const out = [];
  for (const j of ordered.slice(0, 25)) {
    if (!j?.id) continue;
    const { data: detailData } = await getJson(
      deps, `https://${board.slug}.bamboohr.com/careers/${encodeURIComponent(j.id)}/detail`);
    const d = detailData?.result?.jobOpening || {};
    const loc = [d.location?.city || j.location?.city, d.location?.state || j.location?.state,
      d.country || j.atsLocation?.country].filter(Boolean).join(", ");
    const remote = j.isRemote === true || d.isRemote === true;
    out.push(base(board, deps, {
      title: String(d.jobOpeningName || j.jobOpeningName || "Untitled").trim(),
      location: remote && !loc ? "Remote" : loc || "Remote",
      job_type: deps.strOrNull(d.employmentStatusLabel || j.employmentStatusLabel),
      description: d.description ? deps.htmlToText(d.description) : null,
      url: `https://${board.slug}.bamboohr.com/careers/${encodeURIComponent(j.id)}`,
      external_id: `${board.slug}-${j.id}`,
      posted_at: deps.isoOrNull(d.datePosted || d.postedDate),
      salary: deps.strOrNull(d.compensation),
      tags: (d.departmentLabel || j.departmentLabel) ? [String(d.departmentLabel || j.departmentLabel)] : null,
      is_remote: remote,
      workplace_type: remote ? "remote" : null,
    }));
  }
  return out;
}

// Pinpoint public postings.json: every posting + description in one call,
// no posting date (posted_at null = treated fresh; board re-fetch + 7-day
// stale archive retire closed roles). Salary only when employer-visible.
export async function fetchPinpointBoard(board, deps) {
  const { data } = await getJson(deps, `https://${board.slug}.pinpointhq.com/postings.json`);
  if (!Array.isArray(data?.data)) return [];
  return data.data.filter((j) => j && j.id && j.url).map((j) => {
    const wt = String(j.workplace_type || "").toLowerCase();
    const remote = wt === "remote";
    const locName = deps.strOrNull(j.location?.name) ||
      [j.location?.city, j.location?.province].filter(Boolean).join(", ");
    const salary = j.compensation_visible && (j.compensation_minimum || j.compensation_maximum)
      ? `${j.compensation_currency || ""} ${j.compensation_minimum || ""}-${j.compensation_maximum || ""} ${j.compensation_frequency || ""}`.trim()
      : null;
    return base(board, deps, {
      title: j.title || "Untitled",
      location: remote && !locName ? "Remote" : locName || "Remote",
      job_type: deps.strOrNull(j.employment_type_text || j.employment_type),
      description: j.description ? deps.htmlToText(j.description) : null,
      url: j.url,
      external_id: `${board.slug}-${j.id}`,
      posted_at: null,
      salary,
      tags: (j.department?.name || j.job?.department?.name)
        ? [String(j.department?.name || j.job.department.name)] : null,
      is_remote: remote,
      workplace_type: wt || null,
    });
  });
}

// Homerun public Atom feed (feed.homerun.co/{slug}): full body is the
// custom <description> element, summary/content are teasers. <updated>
// can be years old on live roles, so posted_at stays null.
export async function fetchHomerunBoard(board, deps) {
  const res = await deps.timedFetch(`https://feed.homerun.co/${encodeURIComponent(board.slug)}`);
  if (!res.ok) return [];
  const text = await res.text();
  const entries = text.match(/<entry>[\s\S]*?<\/entry>/g) || [];
  const nestedName = (block, tag) => {
    const m = block.match(new RegExp(`<${tag}[^>]*>[\\s\\S]*?<name[^>]*>([\\s\\S]*?)<\\/name>`));
    return m ? deps.htmlToText(m[1]) : null;
  };
  return entries.map((block) => {
    const link = block.match(/<link[^>]*href=["']([^"']+)["']/)?.[1] || null;
    const id = xmlField(block, "id") || link || "";
    const descHtml = block.match(/<description[^>]*>([\s\S]*?)<\/description>/)?.[1] || "";
    const description = descHtml ? deps.htmlToText(descHtml) : null;
    const loc = nestedName(block, "location");
    const title = xmlField(block, "title") ? deps.htmlToText(xmlField(block, "title")) : "Untitled";
    const remote = /\bremote\b/i.test(`${title} ${loc || ""}`);
    return base(board, deps, {
      title,
      location: loc || (remote ? "Remote" : "See posting"),
      job_type: nestedName(block, "type"),
      description,
      url: link,
      external_id: `${board.slug}-${id.split("/").filter(Boolean).pop() || id}`,
      posted_at: null,
      salary: deps.strOrNull(xmlField(block, "salary_indication")),
      tags: nestedName(block, "department") ? [nestedName(block, "department")] : null,
      is_remote: remote,
      workplace_type: remote ? "remote" : null,
    });
  }).filter((j) => j.url);
}

// Rippling public board API: v2 list (grouped by location, structured
// workplaceType per location), v1 detail per remote job for description,
// date, pay and company name. Detail fetches bounded like SmartRecruiters.
export async function fetchRipplingBoard(board, deps) {
  const jobs = [];
  for (let page = 0; page < 5; page++) {
    const { data } = await getJson(deps,
      `https://api.rippling.com/platform/api/ats/v2/board/${encodeURIComponent(board.slug)}/jobs?groupJobsByLocation=true&page=${page}&pageSize=200`);
    const items = data?.items || [];
    if (!items.length) break;
    jobs.push(...items);
    if (page + 1 >= (data.totalPages ?? 1)) break;
  }
  const remote = jobs.filter((j) =>
    (j.locations || []).some((l) => String(l.workplaceType || "").toUpperCase() === "REMOTE")
  ).slice(0, 50);
  const out = [];
  for (const j of remote) {
    const { data: d } = await getJson(deps,
      `https://api.rippling.com/platform/api/ats/v1/board/${encodeURIComponent(board.slug)}/jobs/${encodeURIComponent(j.id)}`);
    const descHtml = [d?.description?.role, d?.description?.company].filter(Boolean).join("\n");
    const remoteLocs = (j.locations || [])
      .filter((l) => String(l.workplaceType || "").toUpperCase() === "REMOTE")
      .map((l) => [l.city, l.stateCode || l.state, l.country].filter(Boolean).join(", ") || "Remote");
    const pay = (d?.payRangeDetails || []).find((p) => p.rangeStart || p.rangeEnd);
    out.push(base(board, deps, {
      title: String(j.name || d?.name || "Untitled").trim(),
      company: deps.strOrNull(d?.companyName) || board.name,
      location: remoteLocs.join("; ") || "Remote",
      job_type: deps.strOrNull(d?.employmentType?.id || d?.employmentType?.label),
      description: descHtml ? deps.htmlToText(descHtml) : null,
      url: j.url || `https://ats.rippling.com/${board.slug}/jobs/${j.id}`,
      external_id: `${board.slug}-${j.id}`,
      posted_at: deps.isoOrNull(d?.createdOn),
      salary: pay ? `${pay.currency || ""} ${pay.rangeStart || ""}-${pay.rangeEnd || ""} ${pay.frequency || ""}`.trim() : null,
      tags: j.department?.name ? [String(j.department.name)] : null,
      is_remote: true,
      workplace_type: "remote",
    }));
  }
  return out;
}

export const NEW_ATS_FETCHERS = {
  smartrecruiters: fetchSmartRecruitersBoard,
  workable: fetchWorkableBoard,
  recruitee: fetchRecruiteeBoard,
  personio: fetchPersonioBoard,
  teamtailor: fetchTeamtailorBoard,
  bamboohr: fetchBambooHrBoard,
  pinpoint: fetchPinpointBoard,
  homerun: fetchHomerunBoard,
  rippling: fetchRipplingBoard,
};

// --- Enterprise ATS (checked 2026-12-24): Oracle Recruiting Cloud,
// Workday, iCIMS, SAP SuccessFactors, JazzHR, Paylocity. All public
// candidate-facing endpoints, no key/login. Composite board slug:
// "host~site" where a tenant host + site code identify the board.
// Detail fetches bounded; remote prefilter before detail where possible.
const REMOTE_RE = /\bremote\b|work from home|telecommut/i;
function splitSlug(board) {
  const [a, b] = String(board.slug).split("~");
  return b ? { host: a, site: b } : { host: board.host || a, site: null };
}
async function getText(deps, url, init) {
  const res = await deps.timedFetch(url, init || {});
  if (!res.ok) return { status: res.status, text: null };
  return { status: res.status, text: await res.text() };
}
function jsonLdJobs(html) {
  const out = [];
  for (const m of String(html || "").matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const d = JSON.parse(m[1].trim());
      for (const item of Array.isArray(d) ? d : [d]) if (item?.["@type"] === "JobPosting") out.push(item);
    } catch { /* ignore */ }
  }
  return out;
}
function ldLocation(ld) {
  const locs = Array.isArray(ld.jobLocation) ? ld.jobLocation : ld.jobLocation ? [ld.jobLocation] : [];
  const parts = locs.map((l) => {
    const a = l?.address || {};
    return [a.addressLocality, a.addressRegion, typeof a.addressCountry === "string" ? a.addressCountry : a.addressCountry?.name]
      .filter(Boolean).join(", ");
  }).filter(Boolean);
  if (String(ld.jobLocationType || "").toUpperCase() === "TELECOMMUTE") parts.unshift("Remote");
  return parts.join("; ") || null;
}

// Oracle Recruiting Cloud: list finder + detail ById. List carries
// workplace type; unknown siteNumber silently returns a default site,
// so discovery validates site against recruitingCESites first.
export async function fetchOracleBoard(board, deps) {
  const { host, site } = splitSlug(board);
  const rows = [];
  for (let page = 0; page < 5; page++) {
    const url = `https://${host}/hcmRestApi/resources/latest/recruitingCEJobRequisitions?onlyData=true&expand=requisitionList.secondaryLocations&finder=findReqs;siteNumber=${encodeURIComponent(site)},limit=200,offset=${page * 200},sortBy=POSTING_DATES_DESC`;
    const { data } = await getJson(deps, url);
    const list = data?.items?.[0]?.requisitionList || [];
    if (!list.length) break;
    rows.push(...list);
    if (list.length < 200) break;
  }
  const remote = rows.filter((j) =>
    /remote/i.test(String(j.WorkplaceType || j.workplaceType || "")) ||
    REMOTE_RE.test(`${j.Title || ""} ${j.PrimaryLocation || ""}`)).slice(0, 40);
  const out = [];
  for (const j of remote) {
    const id = j.Id ?? j.id;
    const { data } = await getJson(deps,
      `https://${host}/hcmRestApi/resources/latest/recruitingCEJobRequisitionDetails?expand=all&onlyData=true&finder=ById;Id=%22${encodeURIComponent(id)}%22,siteNumber=${encodeURIComponent(site)}`);
    const d = data?.items?.[0] || {};
    const html = [d.ExternalDescriptionStr, d.ExternalResponsibilitiesStr, d.ExternalQualificationsStr].filter(Boolean).join("\n");
    out.push(base(board, deps, {
      title: String(j.Title || d.Title || "Untitled").trim(),
      location: [j.PrimaryLocation, ...(j.secondaryLocations || []).map((l) => l.Name || l.name)].filter(Boolean).join("; ") || "Remote",
      job_type: deps.strOrNull(j.JobSchedule || d.JobSchedule),
      description: html ? deps.htmlToText(html) : null,
      url: `https://${host}/hcmUI/CandidateExperience/en/sites/${encodeURIComponent(site)}/job/${encodeURIComponent(id)}`,
      external_id: `${host}-${id}`,
      posted_at: deps.isoOrNull(j.PostedDate || d.PostedDate),
      tags: j.JobFamily ? [String(j.JobFamily)] : null,
      is_remote: /remote/i.test(String(j.WorkplaceType || "")) ? true : null,
      workplace_type: /remote/i.test(String(j.WorkplaceType || "")) ? "remote" : null,
    }));
  }
  return out;
}

// Workday CXS: POST list (limit capped 20), searchText=remote narrows
// enterprise boards; detail GET carries description + startDate.
export async function fetchWorkdayBoard(board, deps) {
  const { host, site } = splitSlug(board);
  const tenant = host.split(".")[0];
  const rows = [];
  const seen = new Set();
  for (let page = 0; page < 25; page++) {
    const res = await deps.timedFetch(`https://${host}/wday/cxs/${tenant}/${encodeURIComponent(site)}/jobs`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json", Origin: `https://${host}`, Referer: `https://${host}/${encodeURIComponent(site)}/` },
      body: JSON.stringify({ appliedFacets: {}, limit: 20, offset: page * 20, searchText: "remote" }),
    });
    if (!res.ok) break;
    const data = await res.json().catch(() => null);
    const list = data?.jobPostings || [];
    const fresh = list.filter((j) => j.externalPath && !seen.has(j.externalPath));
    if (!fresh.length) break;
    for (const j of fresh) { seen.add(j.externalPath); rows.push(j); }
    if (list.length < 20) break;
  }
  const remote = rows.filter((j) => REMOTE_RE.test(`${j.title || ""} ${j.locationsText || ""}`)).slice(0, 40);
  const out = [];
  for (const j of remote) {
    const { data } = await getJson(deps, `https://${host}/wday/cxs/${tenant}/${encodeURIComponent(site)}${j.externalPath}`);
    const d = data?.jobPostingInfo || {};
    out.push(base(board, deps, {
      title: String(d.title || j.title || "Untitled").trim(),
      location: [d.location || j.locationsText, ...(d.additionalLocations || [])].filter(Boolean).join("; ") || "Remote",
      job_type: deps.strOrNull(d.timeType),
      description: d.jobDescription ? deps.htmlToText(d.jobDescription) : null,
      url: d.externalUrl || `https://${host}/${encodeURIComponent(site)}${j.externalPath}`,
      external_id: `${host}-${d.jobReqId || j.bulletFields?.[0] || j.externalPath}`,
      posted_at: deps.isoOrNull(d.startDate),
      is_remote: REMOTE_RE.test(`${j.title || ""} ${j.locationsText || ""} ${d.location || ""}`) ? true : null,
      workplace_type: null,
    }));
  }
  return out;
}

// iCIMS: HTML search cards + JSON-LD detail. Card carries
// Remote/Telecommute field on many tenants.
export async function fetchIcimsBoard(board, deps) {
  const { host } = splitSlug(board);
  const cards = new Map();
  for (let page = 0; page < 5; page++) {
    const { text } = await getText(deps, `https://${host}/jobs/search?ss=1&pr=${page}&in_iframe=1`);
    if (!text) break;
    const before = cards.size;
    for (const m of text.matchAll(/href="(https?:\/\/[^"]*\/jobs\/(\d+)\/[^"]*\/job[^"]*)"/gi)) {
      if (!cards.has(m[2])) cards.set(m[2], { id: m[2], url: m[1].replace(/&amp;/g, "&"), remoteHint: false });
    }
    if (cards.size === before) break;
  }
  // Remote prefilter needs card text; without it detail-check newest 40.
  const out = [];
  for (const card of [...cards.values()].slice(0, 40)) {
    const detailUrl = `https://${host}/jobs/${card.id}/job?in_iframe=1`;
    const { text } = await getText(deps, detailUrl);
    const ld = jsonLdJobs(text)[0];
    if (!ld) continue;
    const loc = ldLocation(ld);
    if (!REMOTE_RE.test(`${ld.title || ""} ${loc || ""}`) && String(ld.jobLocationType || "").toUpperCase() !== "TELECOMMUTE") continue;
    out.push(base(board, deps, {
      title: String(ld.title || "Untitled").trim(),
      company: deps.strOrNull(ld.hiringOrganization?.name) || board.name,
      location: loc || "Remote",
      job_type: deps.strOrNull(Array.isArray(ld.employmentType) ? ld.employmentType[0] : ld.employmentType),
      description: ld.description ? deps.htmlToText(ld.description) : null,
      url: card.url.split("?")[0],
      external_id: `${host}-${card.id}`,
      posted_at: deps.isoOrNull(ld.datePosted),
      is_remote: true,
      workplace_type: "remote",
    }));
  }
  return out;
}

// SAP SuccessFactors Recruiting Marketing: /sitemal.xml RSS with full
// descriptions + g: fields (real SAP path, not a typo). No dates.
export async function fetchSuccessFactorsBoard(board, deps) {
  const { host } = splitSlug(board);
  const { text } = await getText(deps, `https://${host}/sitemal.xml`);
  if (!text) return [];
  const out = [];
  for (const m of text.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
    const block = m[1];
    const titleRaw = xmlField(block, "title") || "";
    const title = titleRaw.replace(/\s*\([^)]*\)\s*$/, "").trim() || "Untitled";
    const loc = xmlField(block, "g:location");
    if (!REMOTE_RE.test(`${title} ${loc || ""}`)) continue;
    out.push(base(board, deps, {
      title,
      company: deps.strOrNull(xmlField(block, "g:employer")) || board.name,
      location: loc || "Remote",
      description: deps.htmlToText(xmlField(block, "description") || "") || null,
      url: xmlField(block, "link"),
      external_id: `${host}-${xmlField(block, "g:id") || xmlField(block, "link")}`,
      posted_at: null,
      salary: deps.strOrNull(xmlField(block, "g:salary")),
      tags: xmlField(block, "g:job_function") ? [xmlField(block, "g:job_function")] : null,
      is_remote: true,
      workplace_type: "remote",
    }));
    if (out.length >= 100) break;
  }
  return out;
}

// JazzHR: public XML export feed with full descriptions, no dates.
export async function fetchJazzHrBoard(board, deps) {
  const { text } = await getText(deps, `https://app.jazz.co/feeds/export/jobs/${encodeURIComponent(board.slug)}`);
  if (!text) return [];
  const out = [];
  for (const m of text.matchAll(/<job>([\s\S]*?)<\/job>/g)) {
    const block = m[1];
    const title = xmlField(block, "title") || "Untitled";
    const loc = [xmlField(block, "city"), xmlField(block, "state"), xmlField(block, "country")].filter(Boolean).join(", ");
    const type = xmlField(block, "type") || "";
    if (!REMOTE_RE.test(`${title} ${loc} ${type}`)) continue;
    const id = xmlField(block, "id") || xmlField(block, "code");
    out.push(base(board, deps, {
      title: title.trim(),
      location: loc || "Remote",
      job_type: deps.strOrNull(type),
      description: deps.htmlToText(xmlField(block, "description") || "") || null,
      url: xmlField(block, "url") || `https://${board.slug}.applytojob.com/apply/${id}`,
      external_id: `${board.slug}-${id}`,
      posted_at: null,
      tags: xmlField(block, "department") ? [xmlField(block, "department")] : null,
      is_remote: true,
      workplace_type: "remote",
    }));
  }
  return out;
}

// Paylocity: board page embeds window.pageData JSON; detail JSON-LD.
export async function fetchPaylocityBoard(board, deps) {
  const guid = board.slug;
  const { text } = await getText(deps, `https://recruiting.paylocity.com/recruiting/jobs/All/${encodeURIComponent(guid)}`);
  if (!text) return [];
  const m = text.match(/window\.pageData\s*=\s*(\{[\s\S]*?\});?\s*<\/script>/);
  let jobs = [], moduleTitle = null;
  if (m) { try { const d = JSON.parse(m[1]); jobs = d?.Jobs || []; moduleTitle = d?.ModuleTitle || null; } catch { jobs = []; } }
  const remote = jobs.filter((j) => REMOTE_RE.test(`${j.JobTitle || ""} ${j.LocationName || ""} ${j.City || ""}`)).slice(0, 25);
  const out = [];
  for (const j of remote) {
    const url = `https://recruiting.paylocity.com/Recruiting/Jobs/Details/${j.JobId}`;
    const { text: detail } = await getText(deps, url);
    const ld = jsonLdJobs(detail)[0];
    out.push(base(board, deps, {
      title: String(ld?.title || j.JobTitle || "Untitled").trim(),
      company: deps.strOrNull(ld?.hiringOrganization?.name) || deps.strOrNull(moduleTitle) || board.name,
      location: (ld && ldLocation(ld)) || [j.City, j.State].filter(Boolean).join(", ") || "Remote",
      description: ld?.description ? deps.htmlToText(ld.description) : null,
      url,
      external_id: `${guid}-${j.JobId}`,
      posted_at: deps.isoOrNull(ld?.datePosted || j.PublishedDate),
      is_remote: true,
      workplace_type: "remote",
    }));
  }
  return out;
}

// Gem: public GraphQL batch endpoint on jobs.gem.com (shared host for
// every board, so keep detail batches small). List carries structured
// locationType; only REMOTE postings get a detail fetch (bounded 50).
// Not-found boards return HTTP 200 with jobBoardExternal null.
const GEM_LIST_QUERY = `query JobBoardList($boardId: String!) {
  oatsExternalJobPostings(boardId: $boardId) { jobPostings {
    id extId title
    locations { id name city isoCountry isRemote extId }
    job { id department { id name extId } locationType employmentType } } }
  jobBoardExternal(vanityUrlPath: $boardId) { id teamDisplayName } }`;
const GEM_DETAIL_QUERY = `query ExternalJobPosting($boardId: String!, $extId: String!) {
  oatsExternalJobPosting(boardId: $boardId, extId: $extId) {
    id title descriptionHtml extId firstPublishedTsSec isUnlistedExternally
    locations { id extId name city isoCountry isRemote }
    job { id locationType employmentType requisitionId teamDisplayName
          department { id extId name } }
    jobPostSectionHtml { introHtml outroHtml }
    compensationHtml } }`;

async function gemGraphql(deps, board, operations) {
  const res = await deps.timedFetch("https://jobs.gem.com/api/public/graphql/batch", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      Origin: "https://jobs.gem.com",
      Referer: `https://jobs.gem.com/${encodeURIComponent(board.slug)}`,
    },
    body: JSON.stringify(operations),
  });
  if (!res.ok) return null;
  try { const data = await res.json(); return Array.isArray(data) ? data : null; }
  catch { return null; }
}

export async function fetchGemBoard(board, deps) {
  const list = await gemGraphql(deps, board, [
    { operationName: "JobBoardList", variables: { boardId: board.slug }, query: GEM_LIST_QUERY },
  ]);
  const root = list?.[0]?.data;
  if (!root?.jobBoardExternal) return [];
  const company = deps.strOrNull(root.jobBoardExternal.teamDisplayName) || board.name;
  const postings = root.oatsExternalJobPostings?.jobPostings || [];
  const remote = postings
    .filter((p) => p?.extId && String(p.job?.locationType || "").toUpperCase() === "REMOTE")
    .slice(0, 50);
  const out = [];
  for (let i = 0; i < remote.length; i += 10) {
    const batch = remote.slice(i, i + 10);
    const details = await gemGraphql(deps, board, batch.map((p) => ({
      operationName: "ExternalJobPosting",
      variables: { boardId: board.slug, extId: String(p.extId) },
      query: GEM_DETAIL_QUERY,
    })));
    batch.forEach((p, idx) => {
      const d = details?.[idx]?.data?.oatsExternalJobPosting;
      if (!d || d.isUnlistedExternally) return;
      const locs = (d.locations?.length ? d.locations : p.locations || [])
        .map((l) => deps.strOrNull(l.name) || [l.city, l.isoCountry].filter(Boolean).join(", "))
        .filter(Boolean);
      const html = [d.jobPostSectionHtml?.introHtml, d.descriptionHtml, d.jobPostSectionHtml?.outroHtml]
        .filter(Boolean).join("\n");
      out.push(base(board, deps, {
        title: String(d.title || p.title || "Untitled").trim(),
        company: deps.strOrNull(d.job?.teamDisplayName) || company,
        location: locs.join("; ") || "Remote",
        job_type: deps.strOrNull(d.job?.employmentType || p.job?.employmentType),
        description: html ? deps.htmlToText(html) : null,
        url: `https://jobs.gem.com/${encodeURIComponent(board.slug)}/${encodeURIComponent(String(p.extId))}`,
        external_id: `${board.slug}-${p.extId}`,
        posted_at: d.firstPublishedTsSec ? deps.isoOrNull(new Date(d.firstPublishedTsSec * 1000).toISOString()) : null,
        salary: d.compensationHtml ? deps.htmlToText(d.compensationHtml) || null : null,
        tags: (d.job?.department?.name || p.job?.department?.name)
          ? [String(d.job?.department?.name || p.job.department.name)] : null,
        is_remote: true,
        workplace_type: "remote",
      }));
    });
  }
  return out;
}

// ADP MyJobs: shared host myjobs.adp.com. Career-site record gives
// clientName (employer) + orgoid; list needs orgoid header and
// Accept-Language en-US. $search=remote is a server-side full-text
// prefilter only; explicit remote evidence is re-checked locally and
// the strict gate in index.js still applies. Description is in-list.
export async function fetchAdpMyJobsBoard(board, deps) {
  const siteRes = await deps.timedFetch(
    `https://myjobs.adp.com/public/staffing/v1/career-site/${encodeURIComponent(board.slug)}`,
    { headers: { Accept: "application/json" } });
  if (!siteRes.ok) return [];
  let site; try { site = await siteRes.json(); } catch { return []; }
  if (!site?.active || site?.settings?.careerSiteType !== "External" || !site?.orgoid) return [];
  const company = deps.strOrNull(site.clientName) || board.name;
  const out = [];
  for (let page = 0; page < 2; page++) {
    const url = `https://myjobs.adp.com/public/staffing/v1/job-requisitions?careerSiteDomain=${encodeURIComponent(board.slug)}&$top=50&$skip=${page * 50}&$select=reqId,jobTitle,postingDate,jobDescription,requisitionLocations&$search=remote`;
    const res = await deps.timedFetch(url, { headers: { Accept: "application/json", orgoid: site.orgoid, "Accept-Language": "en-US" } });
    if (!res.ok) break;
    let data; try { data = await res.json(); } catch { break; }
    const rows = data?.jobRequisitions || [];
    for (const j of rows) {
      if (!j?.reqId || !deps.strOrNull(j.jobTitle)) continue;
      const locs = (j.requisitionLocations || []).map((l) =>
        deps.strOrNull(l?.nameCode?.longName) ||
        [l?.address?.cityName, l?.address?.countrySubdivisionLevel1?.codeValue, l?.address?.country?.codeValue].filter(Boolean).join(", ")
      ).filter(Boolean);
      const location = locs.join("; ") || "Remote";
      const description = j.jobDescription ? deps.htmlToText(j.jobDescription) : null;
      const evidence = `${j.jobTitle} ${location} ${description || ""}`;
      if (!/\b(remote|work from home|work-from-home|wfh)\b/i.test(evidence)) continue;
      out.push(base(board, deps, {
        title: String(j.jobTitle).trim(),
        company,
        location,
        description,
        url: `https://myjobs.adp.com/${encodeURIComponent(board.slug)}/cx/job-details?reqId=${encodeURIComponent(String(j.reqId))}`,
        external_id: `adpmyjobs-${j.reqId}`,
        posted_at: deps.isoOrNull(j.postingDate),
        is_remote: true,
        workplace_type: "remote",
      }));
      if (out.length >= 50) return out;
    }
    if (rows.length < 50) break;
  }
  return out;
}

// Comeet (Spark Hire Recruit): shared host www.comeet.com, composite
// slug "slug~companyUid". One GET of the board page carries embedded
// COMPANY_DATA + COMPANY_POSITIONS_DATA (full descriptions, no token).
// Trap: dead/wrong boards return HTTP 200 generic page with no
// COMPANY_DATA assignment; absence = invalid board, return [].
// Only workplace_type Remote publishes; Hybrid/On-site vetoed here and
// by the strict gate. Multi-location rows share a base uid (suffix
// after "-"); group them, merge locations, one job out. Date is only
// time_updated (edit stamp), so posted_at stays null.
function extractAssignedJson(html, name) {
  const m = new RegExp(name + "\\s*=\\s*").exec(String(html || ""));
  if (!m) return null;
  let i = m.index + m[0].length;
  const open = html[i];
  if (open !== "{" && open !== "[") return null;
  const close = open === "{" ? "}" : "]";
  let depth = 0, inStr = false, esc = false;
  for (let j = i; j < html.length; j++) {
    const c = html[j];
    if (inStr) { if (esc) esc = false; else if (c === "\\") esc = true; else if (c === '"') inStr = false; continue; }
    if (c === '"') inStr = true;
    else if (c === open) depth++;
    else if (c === close && --depth === 0) {
      try { return JSON.parse(html.slice(i, j + 1)); } catch { return null; }
    }
  }
  return null;
}
export async function fetchComeetBoard(board, deps) {
  const [slug, uid] = String(board.slug).split("~");
  if (!slug || !uid) return [];
  const { text } = await getText(deps,
    `https://www.comeet.com/jobs/${encodeURIComponent(slug)}/${encodeURIComponent(uid)}`);
  if (!text) return [];
  const companyData = extractAssignedJson(text, "COMPANY_DATA");
  if (!companyData) return [];
  const positions = extractAssignedJson(text, "COMPANY_POSITIONS_DATA");
  if (!Array.isArray(positions)) return [];
  const company = deps.strOrNull(companyData.name) || board.name;
  const byBase = new Map();
  for (const j of positions) {
    if (!j?.uid || !deps.strOrNull(j.name)) continue;
    if (String(j.workplace_type || "").toLowerCase() !== "remote") continue;
    const baseUid = String(j.uid).split("-")[0];
    const loc = j.location || {};
    const locText = [loc.city, loc.state, loc.country].filter(Boolean).join(", ")
      || deps.strOrNull(loc.name) || "Remote";
    const prev = byBase.get(baseUid);
    if (prev) { if (!prev.locations.includes(locText)) prev.locations.push(locText); continue; }
    const sections = [...(j.custom_fields?.details || j.details || [])]
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
      .map((d) => d?.value).filter(Boolean);
    byBase.set(baseUid, { j, baseUid, locations: [locText], sections });
    if (byBase.size >= 50) break;
  }
  return [...byBase.values()].map(({ j, baseUid, locations, sections }) => base(board, deps, {
    title: String(j.name).trim(),
    company,
    location: locations.join("; "),
    job_type: deps.strOrNull(j.employment_type) === "None" ? null : deps.strOrNull(j.employment_type),
    description: sections.length ? deps.htmlToText(sections.join("\n")) : null,
    url: deps.strOrNull(j.url_comeet_hosted_page) || deps.strOrNull(j.url_active_page)
      || `https://www.comeet.com/jobs/${encodeURIComponent(slug)}/${encodeURIComponent(uid)}`,
    external_id: `${slug}-${baseUid}`,
    posted_at: null,
    tags: deps.strOrNull(j.department) ? [String(j.department)] : null,
    is_remote: true,
    workplace_type: "remote",
  }));
}

Object.assign(NEW_ATS_FETCHERS, {
  adpmyjobs: fetchAdpMyJobsBoard,
  comeet: fetchComeetBoard,
  gem: fetchGemBoard,
  oracle: fetchOracleBoard,
  workday: fetchWorkdayBoard,
  icims: fetchIcimsBoard,
  successfactors: fetchSuccessFactorsBoard,
  jazzhr: fetchJazzHrBoard,
  paylocity: fetchPaylocityBoard,
});

// --- Wave 1 adapters ported 2026-12-28 from freehire (MIT License,
// Copyright (c) 2026 freehire contributors, github.com/strelov1/freehire):
// endpoint logic and provider trap notes reimplemented in JS for
// Manatal, Zoho Recruit, Freshteam, Dover, Gusto and Join. Job data is
// fetched by Eplicant directly from each ATS vendor's public endpoint;
// no freehire API/catalog data is used. Remote gating stays in index.js,
// with stricter per-platform prefilters noted below.

async function postJson(deps, url, body) {
  const res = await deps.timedFetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) return { status: res.status, data: null };
  try { return { status: res.status, data: await res.json() }; }
  catch { return { status: res.status, data: null }; }
}

function decodeHtmlEntities(s) {
  return String(s || "")
    .replace(/&#x([0-9a-f]+);/gi, (_m, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_m, d) => String.fromCodePoint(parseInt(d, 10)))
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
}

// Manatal: keyless career-page API, DRF pagination via "next", full
// description inline, structured is_remote flag, no publish date.
// Staffing-agency heavy platform, so quality filters are strict:
// structured remote flag ONLY (never title/location text), dedupe
// identical title+location reposts within the board, cap 100/board.
export async function fetchManatalBoard(board, deps) {
  const out = [];
  const seen = new Set();
  let next = `https://open.api.manatal.com/open/v3/career-page/${encodeURIComponent(board.slug)}/jobs/`;
  for (let page = 0; page < 20 && next; page++) {
    const { data } = await getJson(deps, next);
    const results = Array.isArray(data?.results) ? data.results : [];
    if (!results.length && page === 0) return [];
    for (const p of results) {
      if (!p?.hash || p.is_remote !== true) continue;
      const title = String(p.position_name || "").trim();
      if (!title || /\b(test|sample|demo|example)\b.*\b(job|posting|position)\b/i.test(title)) continue;
      const loc = deps.strOrNull(p.location_display)
        || [p.city, p.state, p.country].filter(Boolean).join(", ") || "Remote";
      const key = `${title.toLowerCase()}|${loc.toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(base(board, deps, {
        title,
        location: /remote/i.test(loc) ? loc : `Remote (${loc})`,
        job_type: deps.strOrNull(p.contract_details),
        description: p.description ? deps.htmlToText(p.description) : null,
        url: `https://www.careers-page.com/${encodeURIComponent(board.slug)}/job/${encodeURIComponent(p.hash)}`,
        external_id: `${board.slug}-${p.hash}`,
        posted_at: null,
        is_remote: true,
        workplace_type: "remote",
      }));
      if (out.length >= 100) return out;
    }
    next = typeof data?.next === "string" && data.next.startsWith("https://open.api.manatal.com/") ? data.next : null;
  }
  return out;
}

// Zoho Recruit: board slug is the careers host (tenant.zohorecruit.com
// or .eu). Listing embeds openings JSON in hidden input#jobs; body only
// on detail page inside a JS-escaped blob. Detail-fetch remote-flagged
// postings only (bounded 40).
function zohoUnescape(s) {
  let out = String(s || "");
  for (let pass = 0; pass < 8; pass++) {
    const next = out.replace(/\\(x[0-9a-fA-F]{2}|u[0-9a-fA-F]{4}|.)/g, (_m, e) => {
      if (e[0] === "x") return String.fromCharCode(parseInt(e.slice(1), 16));
      if (e[0] === "u") return String.fromCharCode(parseInt(e.slice(1), 16));
      return { n: "\n", t: "\t", r: "" }[e] ?? e;
    });
    if (next === out) break;
    out = next;
  }
  return out;
}
export async function fetchZohoBoard(board, deps) {
  const host = board.host || board.slug;
  const { status, text } = await getText(deps, `https://${host}/jobs/Careers`);
  if (!text) return [];
  // The #jobs input carries value before id, and other hidden inputs
  // precede it: anchor on the exact tag, then read its value attribute
  // (quotes inside are &#34;-encoded, so literal " only delimits).
  const idAt = text.search(/id=["']jobs["']/i);
  if (idAt < 0) return [];
  const tagStart = text.lastIndexOf("<input", idAt);
  const tag = text.slice(tagStart, text.indexOf(">", idAt) + 1);
  const m = tag.match(/value=["']([\s\S]*?)["']/i);
  if (!m) return [];
  let openings;
  try { openings = JSON.parse(decodeHtmlEntities(m[1])); } catch { return []; }
  if (!Array.isArray(openings)) return [];
  const remote = openings.filter((o) => o && o.Publish && o.id && o.Remote_Job === true).slice(0, 40);
  const out = [];
  for (const o of remote) {
    const url = `https://${host}/jobs/Careers/${encodeURIComponent(o.id)}`;
    const { text: detail } = await getText(deps, url);
    if (!detail) continue;
    const dm = detail.match(/\\x22Job_Description\\x22:\\x22([\s\S]*?)\\x22,\\x22[A-Za-z_]/);
    if (!dm) continue;
    const body = deps.htmlToText(decodeHtmlEntities(zohoUnescape(dm[1])));
    if (!body) continue;
    const opened = detail.match(/\\x22Date_Opened\\x22:\\x22([0-9\\-]+)\\x22/);
    const loc = [o.City, o.Country].filter(Boolean).join(", ");
    out.push(base(board, deps, {
      title: String(o.Posting_Title || "Untitled").trim(),
      location: loc ? `Remote (${loc})` : "Remote",
      description: body,
      url,
      external_id: `${host}-${o.id}`,
      posted_at: opened ? deps.isoOrNull(zohoUnescape(opened[1])) : null,
      is_remote: true,
      workplace_type: "remote",
    }));
  }
  return out;
}

// Freshteam: tenant subdomain, /jobs listing paginated ?page=N, job
// pages carry schema.org JobPosting ld+json with remote as the string
// "true"/"false". Detail-fetch bounded 60; gate in index.js decides.
export async function fetchFreshteamBoard(board, deps) {
  const ids = new Map();
  for (let page = 1; page <= 10; page++) {
    const { text } = await getText(deps, `https://${board.slug}.freshteam.com/jobs?page=${page}`);
    if (!text) break;
    let added = 0;
    for (const m of text.matchAll(/href=["']([^"']*\/jobs\/([A-Za-z0-9_-]{12})(?:[/?#"'][^"']*)?)["']/g)) {
      if (!ids.has(m[2])) { ids.set(m[2], m[1]); added++; }
    }
    if (!added) break;
  }
  const out = [];
  for (const [id, href] of [...ids.entries()].slice(0, 60)) {
    const url = href.startsWith("http") ? href : `https://${board.slug}.freshteam.com${href.startsWith("/") ? "" : "/"}${href}`;
    const { text } = await getText(deps, url);
    if (!text) continue;
    const ld = jsonLdJobs(text)[0];
    if (!ld?.title) continue;
    const remote = String(ld.remote || "").toLowerCase() === "true"
      || String(ld.jobLocationType || "").toUpperCase() === "TELECOMMUTE";
    out.push(base(board, deps, {
      title: String(ld.title).trim(),
      company: ld.hiringOrganization?.name || board.name,
      location: ldLocation(ld) || (remote ? "Remote" : "See posting"),
      job_type: deps.strOrNull(Array.isArray(ld.employmentType) ? ld.employmentType[0] : ld.employmentType),
      description: ld.description ? deps.htmlToText(decodeHtmlEntities(ld.description)) : null,
      url,
      external_id: `${board.slug}-${id}`,
      posted_at: deps.isoOrNull(ld.datePosted),
      is_remote: remote,
      workplace_type: remote ? "remote" : null,
    }));
  }
  return out;
}

// Dover: slug resolves to internal client id, paginated listing
// (published, non-sample only), detail carries description/comp.
// Detail-fetch remote workplace_type only (bounded 40).
export async function fetchDoverBoard(board, deps) {
  const { data: resolved } = await getJson(deps,
    `https://app.dover.com/api/v1/careers-page-slug/${encodeURIComponent(board.slug)}`);
  if (!resolved?.id) return [];
  const postings = [];
  let next = `https://app.dover.com/api/v1/careers-page/${encodeURIComponent(resolved.id)}/jobs?limit=300&offset=0`;
  for (let page = 0; page < 10 && next; page++) {
    const { data } = await getJson(deps, next);
    const results = Array.isArray(data?.results) ? data.results : [];
    postings.push(...results.filter((p) => p?.id && p.is_published && !p.is_sample));
    next = typeof data?.next === "string" && data.next.startsWith("https://app.dover.com/") ? data.next : null;
  }
  const remote = postings.filter((p) => String(p.workplace_type || "").toUpperCase() === "REMOTE").slice(0, 40);
  const out = [];
  for (const p of remote) {
    const { data: d } = await getJson(deps,
      `https://app.dover.com/api/v1/inbound/application-portal-job/${encodeURIComponent(p.id)}`);
    if (d && (d.active === false || d.is_private)) continue;
    const locs = (d?.locations || p.locations || [])
      .map((l) => l?.location_option?.display_name || [l?.location_option?.city, l?.location_option?.state, l?.location_option?.country].filter(Boolean).join(", "))
      .filter(Boolean);
    const comp = d?.compensation || {};
    const salary = comp.open_to_sharing_comp && (comp.lower_bound || comp.upper_bound)
      ? `${comp.currency_code || ""} ${comp.lower_bound || ""}-${comp.upper_bound || ""} year`.trim() : null;
    out.push(base(board, deps, {
      title: String(d?.title || p.title || "Untitled").trim(),
      company: deps.strOrNull(d?.client_name) || board.name,
      location: locs.length ? `Remote (${locs.join("; ")})` : "Remote",
      job_type: deps.strOrNull(comp.employment_type),
      description: d?.user_provided_description ? deps.htmlToText(d.user_provided_description) : null,
      url: `https://app.dover.com/apply/${encodeURIComponent(board.slug)}/${encodeURIComponent(p.id)}`,
      external_id: `${board.slug}-${p.id}`,
      posted_at: null,
      salary,
      is_remote: true,
      workplace_type: "remote",
    }));
  }
  return out;
}

// Gusto Hiring: board id is the whole "<slug>-<uuid>" path segment;
// server-rendered HTML only, 25/page, no publish date. Listing rows
// carry title/location/pay/type; body only on posting page.
// Detail-fetch remote-location rows only (bounded 40). Renamed-board
// twins are folded to one board per company uuid at discovery time.
export async function fetchGustoBoard(board, deps) {
  const rows = new Map();
  for (let page = 1; page <= 10; page++) {
    const { text } = await getText(deps, `https://jobs.gusto.com/boards/${encodeURIComponent(board.slug)}?page=${page}`);
    if (!text) break;
    let added = 0;
    for (const m of text.matchAll(/<a[^>]*href=["']([^"']*\/postings\/[^"']*-([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}))["'][^>]*>([\s\S]*?)<\/a>/gi)) {
      if (rows.has(m[2])) continue;
      const inner = m[3];
      const title = decodeHtmlEntities((inner.match(/<h3[^>]*>([\s\S]*?)<\/h3>/i)?.[1] || "").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
      const ps = [...inner.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)]
        .map((x) => decodeHtmlEntities(x[1].replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim());
      if (!title) continue;
      rows.set(m[2], { id: m[2], href: m[1], title, location: ps[0] || "", meta: ps[1] || "" });
      added++;
    }
    if (!added) break;
  }
  const remote = [...rows.values()].filter((r) => REMOTE_RE.test(r.location)).slice(0, 40);
  const out = [];
  for (const r of remote) {
    const url = r.href.startsWith("http") ? r.href : `https://jobs.gusto.com${r.href.startsWith("/") ? "" : "/"}${r.href}`;
    const { text } = await getText(deps, url);
    if (!text) continue;
    const descSection = text.match(/<h[34][^>]*>\s*Description\s*<\/h[34]>([\s\S]*?)(?:<h[34][^>]*>|<\/body>)/i);
    const description = descSection ? deps.htmlToText(descSection[1]) : null;
    if (!description) continue;
    const metaParts = r.meta.split("·").map((x) => x.trim()).filter(Boolean);
    out.push(base(board, deps, {
      title: r.title,
      location: r.location || "Remote",
      job_type: metaParts.length ? metaParts[metaParts.length - 1] : null,
      description,
      url,
      external_id: `${board.slug}-${r.id}`,
      posted_at: null,
      salary: metaParts.length > 1 ? metaParts[metaParts.length - 2] : null,
      is_remote: true,
      workplace_type: "remote",
    }));
  }
  return out;
}

// Join.com: board is the numeric company id; public GraphQL candidate
// API, UI page size 5, detail per posting. Pace detail calls; only
// REMOTE workplaceType postings are hydrated (bounded 40).
const JOIN_LIST_QUERY = "query PublicJobsList($input: PublicJobsQueryInput!) { publicJobs(input: $input) { items { id idParam title createdAt workplaceType city { cityName countryName } } pageInfo { pageCount rowCount } } }";
const JOIN_DETAIL_QUERY = "query PublicJob($input: PublicJobInput!) { publicJob(input: $input) { descriptionHtml company { domain } } }";
async function joinQuery(deps, query, input) {
  const { data } = await postJson(deps, "https://join.com/candidate-api/graphql",
    { query, variables: { input } });
  if (!data || data.errors?.length) return null;
  return data.data || null;
}
export async function fetchJoinBoard(board, deps) {
  const companyId = Number(board.slug);
  if (!Number.isInteger(companyId) || companyId <= 0) return [];
  const items = [];
  for (let page = 1; page <= 40; page++) {
    const data = await joinQuery(deps, JOIN_LIST_QUERY,
      { companyId, paginationPage: { page, pageSize: 5 } });
    const resp = data?.publicJobs;
    if (!resp || !Array.isArray(resp.items)) return page === 1 ? [] : items;
    items.push(...resp.items);
    if (page >= (resp.pageInfo?.pageCount || 0)) break;
  }
  const remote = items.filter((i) => i?.id && i.workplaceType === "REMOTE").slice(0, 40);
  const out = [];
  for (const it of remote) {
    const data = await joinQuery(deps, JOIN_DETAIL_QUERY, { id: it.id });
    const d = data?.publicJob;
    if (!d?.descriptionHtml || !d?.company?.domain) continue;
    const loc = [it.city?.cityName, it.city?.countryName].filter(Boolean).join(", ");
    out.push(base(board, deps, {
      title: String(it.title || "Untitled").trim(),
      location: loc ? `Remote (${loc})` : "Remote",
      description: deps.htmlToText(d.descriptionHtml),
      url: `https://join.com/companies/${encodeURIComponent(d.company.domain)}/${encodeURIComponent(it.idParam)}`,
      external_id: `${board.slug}-${it.id}`,
      posted_at: deps.isoOrNull(it.createdAt),
      is_remote: true,
      workplace_type: "remote",
    }));
  }
  return out;
}

Object.assign(NEW_ATS_FETCHERS, {
  manatal: fetchManatalBoard,
  zohorecruit: fetchZohoBoard,
  freshteam: fetchFreshteamBoard,
  dover: fetchDoverBoard,
  gusto: fetchGustoBoard,
  join: fetchJoinBoard,
});

// --- Wave 2 (2026-12-29): Trakstar Hire (Recruiterbox). Public frontend
// API, no key: GET jsapi.recruiterbox.com/v1/openings?client_name=<slug>.
// Structured allows_remote boolean ONLY (never title/location text);
// description HTML inline; location string or {city,state,country}/{name};
// no publish date (close_date only) so posted_at stays null.
export async function fetchTrakstarBoard(board, deps) {
  const out = [];
  for (let offset = 0; offset < 500; offset += 100) {
    const { data } = await getJson(deps,
      `https://jsapi.recruiterbox.com/v1/openings?client_name=${encodeURIComponent(board.slug)}&offset=${offset}&limit=100`);
    const objects = Array.isArray(data?.objects) ? data.objects : [];
    if (!objects.length) break;
    for (const j of objects) {
      if (!j?.id || j.allows_remote !== true) continue;
      const loc = typeof j.location === "string" ? j.location
        : [j.location?.city, j.location?.state, j.location?.country].filter(Boolean).join(", ") || j.location?.name || "";
      out.push(base(board, deps, {
        title: String(j.title || "Untitled").trim(),
        location: loc && !/^remote$/i.test(loc) ? `Remote (${loc})` : "Remote",
        job_type: deps.strOrNull(j.position_type),
        description: j.description ? deps.htmlToText(j.description) : null,
        url: deps.strOrNull(j.hosted_url) || `https://${board.slug}.recruiterbox.com/jobs/${encodeURIComponent(j.id)}`,
        external_id: `${board.slug}-${j.id}`,
        posted_at: null,
        tags: j.team ? [String(j.team)] : null,
        is_remote: true,
        workplace_type: "remote",
      }));
      if (out.length >= 100) return out;
    }
    if (offset + objects.length >= (data?.meta?.total ?? 0)) break;
  }
  return out;
}
Object.assign(NEW_ATS_FETCHERS, { trakstar: fetchTrakstarBoard });
