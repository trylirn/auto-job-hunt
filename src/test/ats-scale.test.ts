import { describe, expect, it } from "vitest";
// @ts-expect-error plain JS worker modules
import { canonicalUrl, jobFingerprint } from "../../worker/src/board-registry.js";
// @ts-expect-error plain JS worker modules
import { fetchWorkableBoard, fetchRecruiteeBoard, fetchPersonioBoard, fetchTeamtailorBoard, fetchBambooHrBoard, fetchPinpointBoard, fetchHomerunBoard, fetchRipplingBoard, fetchOracleBoard, fetchWorkdayBoard, fetchSuccessFactorsBoard, fetchJazzHrBoard, fetchGemBoard, fetchAdpMyJobsBoard, fetchComeetBoard, fetchManatalBoard, fetchZohoBoard, fetchFreshteamBoard, fetchDoverBoard, fetchGustoBoard, fetchJoinBoard, fetchTrakstarBoard } from "../../worker/src/ats-adapters.js";

const deps = (responses: Record<string, { ok: boolean; json?: unknown; text?: string }>) => ({
  timedFetch: async (url: string) => {
    const r = responses[Object.keys(responses).find((k) => url.includes(k)) || ""];
    return {
      ok: r?.ok ?? false,
      status: r?.ok ? 200 : 404,
      json: async () => r?.json,
      text: async () => r?.text ?? "",
    };
  },
  htmlToText: (h: string) => h.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(),
  strOrNull: (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null),
  isoOrNull: (v: unknown) => (v ? new Date(String(v)).toISOString() : null),
  logo: (slug: string) => `logo:${slug}`,
});

describe("canonicalUrl dedupe", () => {
  it("strips tracking and unifies greenhouse hosts", () => {
    expect(canonicalUrl("https://boards.greenhouse.io/acme/jobs/1?utm_source=x&gh_src=y"))
      .toBe(canonicalUrl("https://job-boards.greenhouse.io/acme/jobs/1"));
  });
  it("strips lever apply suffix", () => {
    expect(canonicalUrl("https://jobs.lever.co/acme/abc/apply"))
      .toBe("https://jobs.lever.co/acme/abc");
  });
  it("fingerprint ignores remote suffix", () => {
    expect(jobFingerprint({ company: "Acme", title: "Engineer (Remote)", location: "Remote" }))
      .toBe(jobFingerprint({ company: "acme", title: "Engineer", location: "remote" }));
  });
});

describe("new ATS adapters", () => {
  it("workable telecommuting flag", async () => {
    const jobs = await fetchWorkableBoard({ source: "workable", slug: "acme", name: "Acme" }, deps({
      "widget/accounts/acme": { ok: true, json: { name: "Acme Inc", jobs: [{ shortcode: "ABC", title: "Dev", telecommuting: true, description: "<p>Build things remotely with us every day</p>", url: "https://apply.workable.com/acme/j/ABC/", published_on: "2026-12-01" }] } },
    }));
    expect(jobs[0]).toMatchObject({ source: "workable", is_remote: true, external_id: "acme-ABC", company: "Acme Inc" });
  });
  it("recruitee remote flag", async () => {
    const jobs = await fetchRecruiteeBoard({ source: "recruitee", slug: "acme", name: "Acme" }, deps({
      "acme.recruitee.com": { ok: true, json: { offers: [{ id: 7, title: "Designer", remote: true, description: "<p>Design</p>", careers_url: "https://acme.recruitee.com/o/designer", published_at: "2026-12-01" }] } },
    }));
    expect(jobs[0]).toMatchObject({ source: "recruitee", is_remote: true, external_id: "acme-7" });
  });
  it("personio xml", async () => {
    const xml = `<workzag-jobs><position><id>42</id><name>Support Lead</name><office>Remote</office><department>Support</department><employmentType>full-time</employmentType><createdAt>2026-12-01</createdAt><jobDescriptions><jobDescription><name>Role</name><value><![CDATA[<p>Help customers</p>]]></value></jobDescription></jobDescriptions></position></workzag-jobs>`;
    const jobs = await fetchPersonioBoard({ source: "personio", slug: "acme", name: "Acme", host: "acme.jobs.personio.com" }, deps({
      "personio.com/xml": { ok: true, text: xml },
    }));
    expect(jobs[0]).toMatchObject({ source: "personio", is_remote: true, external_id: "acme-42" });
    expect(jobs[0].url).toContain("acme.jobs.personio.com/job/42");
  });
  it("teamtailor rss", async () => {
    const rss = `<rss><channel><title>Acme</title><item><title>Remote Engineer</title><link>https://acme.teamtailor.com/jobs/99-remote-engineer</link><guid>https://acme.teamtailor.com/jobs/99-remote-engineer</guid><pubDate>Mon, 01 Dec 2026 00:00:00 GMT</pubDate><description>&lt;p&gt;Remote role&lt;/p&gt;</description></item></channel></rss>`;
    const jobs = await fetchTeamtailorBoard({ source: "teamtailor", slug: "acme", name: "Acme" }, deps({
      "teamtailor.com/jobs.rss": { ok: true, text: rss },
    }));
    expect(jobs[0]).toMatchObject({ source: "teamtailor", is_remote: true });
  });
});

describe("scale-up ATS adapters", () => {
  it("bamboohr list + detail", async () => {
    const jobs = await fetchBambooHrBoard({ source: "bamboohr", slug: "acme", name: "Acme" }, deps({
      "careers/list": { ok: true, json: { result: [{ id: 5, jobOpeningName: "Remote Dev", isRemote: true, location: { city: "Austin", state: "TX" } }] } },
      "careers/5/detail": { ok: true, json: { result: { jobOpening: { jobOpeningName: "Remote Dev", description: "<p>Build</p>", datePosted: "2026-12-01", compensation: "$100k" } } } },
    }));
    expect(jobs[0]).toMatchObject({ source: "bamboohr", is_remote: true, external_id: "acme-5", salary: "$100k" });
    expect(jobs[0].url).toBe("https://acme.bamboohr.com/careers/5");
  });
  it("pinpoint postings.json, salary only when visible", async () => {
    const jobs = await fetchPinpointBoard({ source: "pinpoint", slug: "acme", name: "Acme" }, deps({
      "postings.json": { ok: true, json: { data: [
        { id: "u1", title: "Designer", url: "https://acme.pinpointhq.com/en/postings/u1", workplace_type: "remote", location: { name: "Remote (UK)" }, description: "<p>Design</p>", compensation_visible: true, compensation_minimum: 50000, compensation_maximum: 70000, compensation_currency: "GBP", compensation_frequency: "year" },
        { id: "u2", title: "Ops", url: "https://acme.pinpointhq.com/en/postings/u2", workplace_type: "onsite", location: { name: "London" }, description: "<p>Ops</p>", compensation_visible: false, compensation_minimum: 1 },
      ] } },
    }));
    expect(jobs[0]).toMatchObject({ source: "pinpoint", is_remote: true, external_id: "acme-u1" });
    expect(jobs[0].salary).toContain("50000");
    expect(jobs[1].salary).toBeNull();
  });
  it("homerun atom description element, not teaser", async () => {
    const xml = `<feed><title>Acme</title><entry><title>Remote Support</title><link href="https://acme.homerun.co/remote-support"/><id>https://acme.homerun.co/remote-support</id><summary>teaser</summary><description type="html">&lt;p&gt;Full body here&lt;/p&gt;</description><location><name>Remote</name></location><department><name>Support</name></department></entry></feed>`;
    const jobs = await fetchHomerunBoard({ source: "homerun", slug: "acme", name: "Acme" }, deps({
      "feed.homerun.co/acme": { ok: true, text: xml },
    }));
    expect(jobs[0]).toMatchObject({ source: "homerun", is_remote: true, title: "Remote Support" });
    expect(jobs[0].description).toContain("Full body");
  });
  it("rippling remote locations only + detail", async () => {
    const jobs = await fetchRipplingBoard({ source: "rippling", slug: "acme", name: "Acme" }, deps({
      "v2/board/acme/jobs": { ok: true, json: { totalPages: 1, totalItems: 2, items: [
        { id: "r1", name: "Engineer", url: "https://ats.rippling.com/acme/jobs/r1", locations: [{ city: "Remote", country: "US", workplaceType: "REMOTE" }] },
        { id: "r2", name: "Office Mgr", url: "https://ats.rippling.com/acme/jobs/r2", locations: [{ city: "NYC", workplaceType: "ON_SITE" }] },
      ] } },
      "v1/board/acme/jobs/r1": { ok: true, json: { companyName: "Acme Inc", createdOn: "2026-12-01T00:00:00Z", description: { role: "<p>Build</p>", company: "<p>About</p>" } } },
    }));
    expect(jobs).toHaveLength(1);
    expect(jobs[0]).toMatchObject({ source: "rippling", is_remote: true, company: "Acme Inc", external_id: "acme-r1" });
  });
});

describe("enterprise ATS adapters", () => {
  it("oracle remote workplace + detail description", async () => {
    const jobs = await fetchOracleBoard(
      { source: "oracle", slug: "ejwl.fa.us2.oraclecloud.com~cx", name: "Marriott" },
      deps({
        recruitingCEJobRequisitions: { ok: true, json: { items: [{ TotalJobsCount: 2, requisitionList: [
          { Id: "1", Title: "Remote Analyst", PrimaryLocation: "Remote, US", WorkplaceType: "Remote", PostedDate: "2026-12-20" },
          { Id: "2", Title: "Hotel Clerk", PrimaryLocation: "Austin, TX", WorkplaceType: "On-site" },
        ] }] } },
        recruitingCEJobRequisitionDetails: { ok: true, json: { items: [{ ExternalDescriptionStr: "<p>Long role description here for the analyst position.</p>" }] } },
      }));
    expect(jobs).toHaveLength(1);
    expect(jobs[0].url).toContain("/sites/cx/job/1");
    expect(jobs[0].description).toContain("Long role description");
  });
  it("workday remote search + detail", async () => {
    const jobs = await fetchWorkdayBoard(
      { source: "workday", slug: "acme.wd5.myworkdayjobs.com~external", name: "Acme" },
      deps({
        "/jobs": { ok: true, json: { total: 1, jobPostings: [
          { title: "Engineer (Remote)", externalPath: "/job/Remote/Engineer_R1", locationsText: "Remote, US", bulletFields: ["R1"] },
        ] } },
        "/job/Remote/Engineer_R1": { ok: true, json: { jobPostingInfo: {
          title: "Engineer (Remote)", location: "Remote, US", jobDescription: "<p>Build things remotely with the team every day.</p>",
          startDate: "2026-12-21", jobReqId: "R1", externalUrl: "https://acme.wd5.myworkdayjobs.com/external/job/Remote/Engineer_R1",
        } } },
      }));
    expect(jobs).toHaveLength(1);
    expect(jobs[0].posted_at).toContain("2026-12-21");
  });
  it("successfactors sitemal feed remote only", async () => {
    const xml = `<rss><channel>
      <item><title>Data Analyst (Remote, US)</title><link>https://acme.jobs.hr.cloud.sap/job/1</link>
      <description>&lt;p&gt;Analyse data for remote teams across regions daily.&lt;/p&gt;</description>
      <g:id>1</g:id><g:employer>Acme Corp</g:employer><g:location>Remote, US</g:location></item>
      <item><title>Plant Operator (Ohio, US)</title><link>https://acme.jobs.hr.cloud.sap/job/2</link>
      <description>On site plant work.</description><g:id>2</g:id><g:employer>Acme Corp</g:employer><g:location>Ohio, US</g:location></item>
      </channel></rss>`;
    const jobs = await fetchSuccessFactorsBoard(
      { source: "successfactors", slug: "acme.jobs.hr.cloud.sap", name: "Acme" },
      deps({ "sitemal.xml": { ok: true, text: xml } }));
    expect(jobs).toHaveLength(1);
    expect(jobs[0].company).toBe("Acme Corp");
    expect(jobs[0].title).toBe("Data Analyst");
  });
  it("jazzhr feed remote only", async () => {
    const xml = `<jobs><job><id>9</id><title>Support Rep</title><city>Remote</city><state></state><country>US</country>
      <type>Full-Time</type><description>&lt;p&gt;Support customers from home with care and speed daily.&lt;/p&gt;</description></job></jobs>`;
    const jobs = await fetchJazzHrBoard(
      { source: "jazzhr", slug: "acme", name: "Acme" },
      deps({ "feeds/export": { ok: true, text: xml } }));
    expect(jobs).toHaveLength(1);
    expect(jobs[0].url).toContain("applytojob.com");
  });
});

describe("gem adapter", () => {
  it("remote-only via locationType, detail batch, teamDisplayName", async () => {
    const gemDeps = {
      timedFetch: async (_url: string, init: { body?: string }) => {
        const ops = JSON.parse(init.body || "[]");
        const data = ops[0].operationName === "JobBoardList"
          ? [{ data: { jobBoardExternal: { id: "b1", teamDisplayName: "Acme Inc" },
              oatsExternalJobPostings: { jobPostings: [
                { extId: "111", title: "Remote Engineer", locations: [{ name: "Remote - US", isRemote: true }], job: { locationType: "REMOTE", employmentType: "FULL_TIME", department: { name: "Engineering" } } },
                { extId: "222", title: "Office Manager", locations: [{ name: "Austin", isRemote: false }], job: { locationType: "IN_OFFICE", employmentType: "FULL_TIME" } },
                { extId: "333", title: "Hybrid Designer", locations: [], job: { locationType: "HYBRID", employmentType: "FULL_TIME" } },
              ] } } }]
          : ops.map(() => ({ data: { oatsExternalJobPosting: {
              title: "Remote Engineer", extId: "111", isUnlistedExternally: false,
              descriptionHtml: "<p>Build things remotely with the team every day.</p>",
              firstPublishedTsSec: 1766275200,
              locations: [{ name: "Remote - US", isRemote: true }],
              job: { locationType: "REMOTE", employmentType: "FULL_TIME", teamDisplayName: "Acme Inc", department: { name: "Engineering" } },
              compensationHtml: "<p>$120,000 per year</p>",
            } } }));
        return { ok: true, status: 200, json: async () => data, text: async () => "" };
      },
      htmlToText: (h: string) => h.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(),
      strOrNull: (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null),
      isoOrNull: (v: unknown) => (v ? new Date(String(v)).toISOString() : null),
      logo: (slug: string) => `logo:${slug}`,
    };
    const jobs = await fetchGemBoard({ source: "gem", slug: "acme", name: "Acme" }, gemDeps);
    expect(jobs).toHaveLength(1);
    expect(jobs[0]).toMatchObject({ source: "gem", is_remote: true, workplace_type: "remote", company: "Acme Inc", external_id: "acme-111", location: "Remote - US" });
    expect(jobs[0].url).toBe("https://jobs.gem.com/acme/111");
    expect(jobs[0].description).toContain("Build things remotely");
  });
  it("unknown board (jobBoardExternal null) returns empty", async () => {
    const jobs = await fetchGemBoard({ source: "gem", slug: "nope", name: "Nope" }, {
      timedFetch: async () => ({ ok: true, status: 200, json: async () => [{ data: { jobBoardExternal: null, oatsExternalJobPostings: { jobPostings: [] } } }], text: async () => "" }),
      htmlToText: (h: string) => h, strOrNull: (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null),
      isoOrNull: () => null, logo: (slug: string) => `logo:${slug}`,
    });
    expect(jobs).toEqual([]);
  });
});

describe("adp myjobs adapter", () => {
  it("clientName, $search prefilter rechecked for explicit remote", async () => {
    const jobs = await fetchAdpMyJobsBoard({ source: "adpmyjobs", slug: "acme", name: "Acme" }, deps({
      "career-site/acme": { ok: true, json: { active: true, clientName: "Acme Inc", orgoid: "org1", settings: { careerSiteType: "External" } } },
      "job-requisitions": { ok: true, json: { count: 2, jobRequisitions: [
        { reqId: "123", jobTitle: "Remote Support Specialist", postingDate: "2026-12-20T00:00:00Z", jobDescription: "<p>Work from home helping customers every day.</p>", requisitionLocations: [{ nameCode: { longName: "Remote - US" } }] },
        { reqId: "124", jobTitle: "Store Manager", postingDate: "2026-12-20T00:00:00Z", jobDescription: "<p>Lead our store team in person.</p>", requisitionLocations: [{ address: { cityName: "Austin", countrySubdivisionLevel1: { codeValue: "TX" } } }] },
      ] } },
    }));
    expect(jobs).toHaveLength(1);
    expect(jobs[0]).toMatchObject({ source: "adpmyjobs", is_remote: true, company: "Acme Inc", external_id: "adpmyjobs-123", location: "Remote - US" });
    expect(jobs[0].url).toBe("https://myjobs.adp.com/acme/cx/job-details?reqId=123");
  });
  it("inactive/internal site returns empty", async () => {
    const jobs = await fetchAdpMyJobsBoard({ source: "adpmyjobs", slug: "acme", name: "Acme" }, deps({
      "career-site/acme": { ok: true, json: { active: true, clientName: "Acme", orgoid: "o", settings: { careerSiteType: "Internal" } } },
    }));
    expect(jobs).toEqual([]);
  });
});

describe("comeet adapter", () => {
  it("embedded JSON, remote only, multi-location uid grouping", async () => {
    const positions = [
      { uid: "7D.766", name: "Remote Engineer", workplace_type: "Remote", employment_type: "Full-time",
        location: { city: "Austin", state: "TX", country: "US", name: "Remote" },
        custom_fields: { details: [{ name: "About", value: "<p>Build remotely with the team every day.</p>", order: 1 }] },
        url_comeet_hosted_page: "https://www.comeet.com/jobs/acme/08.008/remote-engineer/7D.766", department: "Engineering" },
      { uid: "7D.766-80.50D", name: "Remote Engineer", workplace_type: "Remote",
        location: { city: "Denver", state: "CO", country: "US" }, custom_fields: { details: [] } },
      { uid: "AA.111", name: "Hybrid Designer", workplace_type: "Hybrid",
        location: { city: "NYC", country: "US" }, custom_fields: { details: [{ value: "<p>Hybrid</p>", order: 1 }] } },
    ];
    const html = `<script>var x; COMPANY_DATA = {"name":"Acme Inc","company_uid":"08.008"};
      COMPANY_POSITIONS_DATA = ${JSON.stringify(positions)};</script>`;
    const jobs = await fetchComeetBoard({ source: "comeet", slug: "acme~08.008", name: "Acme" }, deps({
      "comeet.com/jobs/acme": { ok: true, text: html },
    }));
    expect(jobs).toHaveLength(1);
    expect(jobs[0]).toMatchObject({ source: "comeet", is_remote: true, workplace_type: "remote",
      company: "Acme Inc", external_id: "acme-7D.766", posted_at: null });
    expect(jobs[0].location).toContain("Austin");
    expect(jobs[0].location).toContain("Denver");
    expect(jobs[0].description).toContain("Build remotely");
  });
  it("generic dead-board page (no COMPANY_DATA) returns empty", async () => {
    const jobs = await fetchComeetBoard({ source: "comeet", slug: "dead~08.008", name: "Dead" }, deps({
      "comeet.com/jobs/dead": { ok: true, text: "<html>An error occured, no open positions {{company.name}}</html>" },
    }));
    expect(jobs).toEqual([]);
  });
});

describe("wave 1 freehire-port adapters", () => {
  it("manatal structured remote only + repost dedupe", async () => {
    const jobs = await fetchManatalBoard({ source: "manatal", slug: "acme", name: "Acme" }, deps({
      "career-page/acme/jobs": { ok: true, json: { count: 3, next: null, results: [
        { hash: "h1", position_name: "Remote Dev", is_remote: true, location_display: "Berlin, Germany", description: "<p>Build</p>", contract_details: "Full-time" },
        { hash: "h2", position_name: "Remote Dev", is_remote: true, location_display: "Berlin, Germany", description: "<p>Build</p>" },
        { hash: "h3", position_name: "Remote Sales", is_remote: false, location_display: "Remote", description: "<p>Sell</p>" },
      ] } },
    }));
    expect(jobs).toHaveLength(1);
    expect(jobs[0]).toMatchObject({ source: "manatal", is_remote: true, external_id: "acme-h1", location: "Remote (Berlin, Germany)" });
    expect(jobs[0].url).toBe("https://www.careers-page.com/acme/job/h1");
  });
  it("zoho embedded listing + escaped detail", async () => {
    const listing = `<input id="jobs" value="[{&#34;id&#34;:&#34;9&#34;,&#34;Posting_Title&#34;:&#34;Support Lead&#34;,&#34;City&#34;:&#34;Remote&#34;,&#34;Country&#34;:&#34;India&#34;,&#34;Remote_Job&#34;:true,&#34;Publish&#34;:true}]">`;
    const detail = "blob \\x22Job_Description\\x22:\\x22<p>Help customers every day</p>\\x22,\\x22Date_Opened\\x22:\\x222026\\-12\\-01\\x22";
    const jobs = await fetchZohoBoard({ source: "zohorecruit", slug: "acme.zohorecruit.com", name: "Acme" }, deps({
      "jobs/Careers/9": { ok: true, text: detail },
      "jobs/Careers": { ok: true, text: listing },
    }));
    expect(jobs).toHaveLength(1);
    expect(jobs[0]).toMatchObject({ source: "zohorecruit", is_remote: true, title: "Support Lead" });
    expect(jobs[0].description).toContain("Help customers");
  });
  it("freshteam ld+json remote string", async () => {
    const listing = `<a href="/jobs/AbCdEfGhIjKl/remote-dev">Dev</a>`;
    const detail = `<script type="application/ld+json">${JSON.stringify({ "@type": "JobPosting", title: "Remote Dev", description: "<p>Build things</p>", datePosted: "2026-12-01", remote: "true", jobLocation: { address: { addressLocality: "Berlin", addressCountry: "DE" } }, hiringOrganization: { name: "Acme Inc" } })}</script>`;
    const jobs = await fetchFreshteamBoard({ source: "freshteam", slug: "acme", name: "Acme" }, deps({
      "jobs/AbCdEfGhIjKl": { ok: true, text: detail },
      "freshteam.com/jobs?page=1": { ok: true, text: listing },
      "freshteam.com/jobs?page=2": { ok: true, text: listing },
    }));
    expect(jobs).toHaveLength(1);
    expect(jobs[0]).toMatchObject({ source: "freshteam", is_remote: true, company: "Acme Inc", external_id: "acme-AbCdEfGhIjKl" });
  });
  it("dover slug resolve + remote detail, sample excluded", async () => {
    const jobs = await fetchDoverBoard({ source: "dover", slug: "acme", name: "Acme" }, deps({
      "careers-page-slug/acme": { ok: true, json: { id: "client-1" } },
      "careers-page/client-1/jobs": { ok: true, json: { next: null, results: [
        { id: "j1", title: "Engineer", workplace_type: "REMOTE", is_published: true, is_sample: false, locations: [] },
        { id: "j2", title: "Sample", workplace_type: "REMOTE", is_published: true, is_sample: true, locations: [] },
      ] } },
      "application-portal-job/j1": { ok: true, json: { id: "j1", title: "Engineer", active: true, is_private: false, client_name: "Acme Inc", user_provided_description: "<p>Build</p>", locations: [{ location_option: { display_name: "United States" } }], compensation: { open_to_sharing_comp: true, lower_bound: 100000, upper_bound: 150000, currency_code: "USD", employment_type: "FULL_TIME" } } },
    }));
    expect(jobs).toHaveLength(1);
    expect(jobs[0]).toMatchObject({ source: "dover", is_remote: true, company: "Acme Inc", location: "Remote (United States)" });
    expect(jobs[0].salary).toContain("100000");
  });
  it("gusto listing row + description section", async () => {
    const uuid = "11111111-2222-3333-4444-555555555555";
    const listing = `<a href="/postings/remote-dev-${uuid}"><h3>Remote Dev</h3><p>Remote, US</p><p>$70,000 - $90,000 per year · Full time</p></a>`;
    const detail = `<h1>Remote Dev</h1><h3>Description</h3><div><p>Build great things with our distributed team every day.</p></div><h3>Salary</h3><p>x</p>`;
    const jobs = await fetchGustoBoard({ source: "gusto", slug: `acme-${uuid}`, name: "Acme" }, deps({
      "postings/remote-dev": { ok: true, text: detail },
      "boards/acme": { ok: true, text: listing },
    }));
    expect(jobs).toHaveLength(1);
    expect(jobs[0]).toMatchObject({ source: "gusto", is_remote: true, title: "Remote Dev", salary: "$70,000 - $90,000 per year" });
  });
  it("join graphql remote only + detail", async () => {
    const jobs = await fetchJoinBoard({ source: "join", slug: "54", name: "Join" }, deps({
      "candidate-api/graphql": { ok: true, json: { data: { publicJobs: { items: [
        { id: 1, idParam: "1-remote-dev", title: "Remote Dev", createdAt: "2026-12-01T00:00:00Z", workplaceType: "REMOTE", city: { cityName: "Berlin", countryName: "Germany" } },
        { id: 2, idParam: "2-office", title: "Office Mgr", workplaceType: "ONSITE", city: null },
      ], pageInfo: { pageCount: 1, rowCount: 2 } }, publicJob: { descriptionHtml: "<p>Build</p>", company: { domain: "acme" } } } } },
    }));
    expect(jobs).toHaveLength(1);
    expect(jobs[0]).toMatchObject({ source: "join", is_remote: true, external_id: "54-1", location: "Remote (Berlin, Germany)" });
    expect(jobs[0].url).toBe("https://join.com/companies/acme/1-remote-dev");
  });
});

describe("wave 2 trakstar adapter (2026-12-29)", () => {
  it("structured allows_remote only, location object, no invented date", async () => {
    const jobs = await fetchTrakstarBoard({ source: "trakstar", slug: "acme", name: "Acme" }, deps({
      "jsapi.recruiterbox.com": { ok: true, json: { meta: { offset: 0, limit: 100, total: 2 }, objects: [
        { id: "a1", title: "Remote Dev", allows_remote: true, location: { city: "Berlin", country: "Germany" }, description: "<p>Build</p>", hosted_url: "https://acme.recruiterbox.com/jobs/a1", position_type: "full_time", team: "Eng" },
        { id: "a2", title: "Remote Sales", allows_remote: false, location: "Remote", description: "<p>Sell</p>" },
      ] } },
    }));
    expect(jobs).toHaveLength(1);
    expect(jobs[0]).toMatchObject({ source: "trakstar", is_remote: true, external_id: "acme-a1", location: "Remote (Berlin, Germany)", posted_at: null });
  });
});

describe("D1 cost audit 2026-12-29", () => {
  it("boardResultStatement tiers zero-yield to C and backs off failures without a SELECT", async () => {
    // @ts-expect-error plain JS worker modules
    const { boardResultStatement } = await import("../../worker/src/board-registry.js");
    const stmts: { sql: string; args: unknown[] }[] = [];
    const db = { prepare: (sql: string) => ({ bind: (...args: unknown[]) => { stmts.push({ sql, args }); return stmts[stmts.length - 1]; } }) };
    boardResultStatement(db, { id: "greenhouse:acme", tier: "B" }, { ok: true, seen: 10, remote: 0, inserted: 0 });
    expect(stmts[0].args).toContain("C");
    expect(stmts[0].args).toContain(2880);
    boardResultStatement(db, { id: "greenhouse:acme", tier: "B", consecutive_failures: 2 }, { ok: false, status: 404, error: "gone" });
    expect(stmts[1].args).toContain(3);
    expect(stmts[1].args).toContain("dead");
    expect(stmts.every((s) => !/SELECT/i.test(s.sql))).toBe(true);
  });

  it("seedRegistry inserts only missing boards", async () => {
    // @ts-expect-error plain JS worker modules
    const { seedRegistry, ALL_BOARDS, boardId } = await import("../../worker/src/board-registry.js");
    const existing = ALL_BOARDS.slice(0, ALL_BOARDS.length - 3).map(boardId);
    let inserted = 0;
    const db = {
      prepare: (sql: string) => ({
        first: async () => ({ n: existing.length }),
        all: async () => ({ results: existing.map((id: string) => ({ id })) }),
        bind: () => ({ sql }),
      }),
      batch: async (batch: unknown[]) => { inserted += batch.length; return batch.map(() => ({ meta: { changes: 1 } })); },
    };
    const r = await seedRegistry(db);
    expect(inserted).toBe(3);
    expect(r.seeded).toBe(3);
  });
});
