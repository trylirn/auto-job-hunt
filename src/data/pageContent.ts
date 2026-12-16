// Shared substantive page copy, rendered by BOTH the React pages and the
// Cloudflare middleware prerenderer (via generated functions/_shared/seo-data.js)
// so crawlers and visitors read the same content. Plain data, no imports.
// Placeholders like {name} / {count} / {company} are filled with live values
// by fillContent() on each side. Keep claims honest: eligibility is whatever
// the employer stated — never claim every job is open worldwide.

export interface ContentSection {
  heading: string;
  paragraphs: string[];
  list?: string[];
}

export interface FaqEntry {
  question: string;
  answer: string;
}

/** Fill {key} placeholders; unknown keys are left untouched. */
export function fillContent<T>(value: T, vars: Record<string, string>): T {
  if (typeof value === "string") {
    return value.replace(/\{(\w+)\}/g, (m, k) => vars[k] ?? m) as T;
  }
  if (Array.isArray(value)) return value.map((v) => fillContent(v, vars)) as T;
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) out[k] = fillContent(v, vars);
    return out as T;
  }
  return value;
}

/** Extra FAQ entries beyond HOME_FAQS (shared: React /faq + middleware). */
export const FAQ_EXTRA: FaqEntry[] = [
  {
    question: "How do I apply for a job on Eplicant?",
    answer:
      "Open a listing and use its apply link — applications go directly to the employer on their own site or applicant tracking system. Eplicant does not charge job seekers and you never need an account to apply. Before you spend time on an application, check the eligibility label: it tells you whether the employer accepts candidates worldwide, only in a named region, or only in named countries.",
  },
  {
    question: "Are all jobs on Eplicant fully remote?",
    answer:
      "Yes, Eplicant is a remote-only board and hybrid or on-site roles are excluded. Fully remote does not always mean open everywhere, though: many employers limit where you may live for payroll, tax or legal reasons. That limit is shown on every listing, so check it before applying rather than assuming a remote role accepts candidates from your country.",
  },
  {
    question: "How can I post a remote job?",
    answer:
      "Use the Post a remote job page at eplicant.com/submit. Posting is free and no account is required. Listings must be for a fully remote role, and you must state where candidates may live — worldwide, named regions, or named countries — so applicants can tell at a glance whether they are eligible.",
  },
  {
    question: "How often are new remote jobs added?",
    answer:
      "Employers' hiring systems are re-checked every 2 hours, so new fully remote roles appear throughout the day and closed roles are removed when they disappear from the source feed. The weekly newsletter at eplicant.com/newsletter sends a digest of recent listings if you would rather not check the board yourself.",
  },
  {
    question: "A listing looks wrong or has closed. What should I do?",
    answer:
      "Closed listings are removed and their pages return a 'no longer available' notice. If a live listing looks incorrect, misleading or suspicious — for example it asks you to pay for equipment, training or an application — do not apply, and contact the team via eplicant.com/contact so it can be checked and removed if necessary.",
  },
];

export const FAQ_GUIDE: ContentSection[] = [
  {
    heading: "Reading an Eplicant listing in 30 seconds",
    paragraphs: [
      "Start with the eligibility label, because it decides whether the rest of the listing is relevant to you. A green worldwide label means the employer stated the role is open to candidates anywhere. A region or country label means only people living in the named places can apply, however strong their experience. An 'eligibility not stated' label means the employer wrote 'remote' without saying where candidates may live; the role may still be open to you, but confirm on the application page before writing a tailored application.",
      "Next, check when the role was added and whether a salary is stated. Listings are re-checked against employers' hiring systems every 2 hours and removed when they close, so a live listing should still be open — but popular roles can fill quickly, and applying early, with an application tailored to the actual requirements, beats applying late with a generic one. Finally, use the apply link to reach the employer's own page and re-read the requirements there: the employer's page is the source of truth if anything differs.",
    ],
  },
];

export const HOME_GUIDE: ContentSection[] = [
  {
    heading: "How eligibility labels work",
    paragraphs: [
      "Not every remote job is open to everyone. Employers often limit hiring to particular countries or regions because of payroll, tax, employment law or time-zone coverage, and a listing that simply says 'remote' leaves you guessing. Eplicant labels every role by who can apply, using only what the employer stated in their own listing: worldwide, a named region, named countries, or 'eligibility not stated' when the employer did not say. We never infer 'worldwide' from the word 'remote'.",
      "That label is the fastest filter on the board. If you need roles open from where you live, start with the worldwide filter or browse by country, then narrow by category. When you find a role that fits, apply on the employer's own site — Eplicant never collects applications and never charges job seekers. If a listing ever asks you for money, for equipment, training or an application fee, it is not legitimate: report it and walk away.",
    ],
  },
];

export const JOBS_INDEX_GUIDE: ContentSection[] = [
  {
    heading: "Why remote jobs are grouped by country",
    paragraphs: [
      "A remote job is not automatically a job you can do from anywhere. Even when the work itself is done entirely online, the employer still has to employ you somewhere: they need a legal way to pay you, withhold the right taxes, follow local employment rules and, for many teams, overlap enough working hours with colleagues and customers. That is why so many listings say 'Remote — United States', 'Remote — EMEA' or name a short list of countries instead of opening the role to the whole world.",
      "This page groups live roles by the places named in their eligibility. Pick your country to see roles whose listings explicitly include it, or choose the worldwide hub for roles the employer stated are open anywhere. Region hubs such as Europe or Latin America collect roles open across that region. Counts change as employers publish and close roles, and the board is re-checked every 2 hours, so a hub that looks small today may grow tomorrow — and hubs with only a handful of roles are kept out of search indexes until they have enough live jobs to be useful.",
    ],
  },
  {
    heading: "How to use a country hub well",
    paragraphs: [
      "Treat the hub as a shortlist, not a guarantee. Eligibility wording comes from the employer's own listing, and employers occasionally update it, so always confirm the location requirement on the application page before investing in a tailored application. If a role you love is limited to a neighbouring country or a region you are not in, it is almost never worth applying anyway and hoping: applicant tracking systems often screen on location automatically, and recruiters cannot usually make exceptions for payroll reasons.",
      "A practical routine is to check your country hub and the worldwide hub together, sorted by newest first, and apply early to the roles you genuinely match. Tailor your CV to the requirements in the listing, state your location and time zone clearly so there is no doubt about eligibility, and keep a simple record of where you applied and when. If your country has few live roles right now, browse by category as well — new roles arrive throughout the day, and the weekly newsletter collects recent worldwide and country-eligible openings so you do not have to refresh the board.",
    ],
    list: [
      "Check the eligibility label first: worldwide, region, named countries, or not stated.",
      "Confirm the location requirement again on the employer's application page.",
      "State where you live and your time zone in your application — it removes doubt.",
      "Apply early and tailor to the listing; generic applications rarely survive screening.",
      "Never pay to apply. A real employer will not charge for equipment, training or placement.",
    ],
  },
  {
    heading: "Worldwide, region and country roles: what is the difference?",
    paragraphs: [
      "A worldwide role is one where the employer explicitly said candidates anywhere can apply. These attract the most competition, so proof of remote-working skill — clear writing, asynchronous communication, reliable overlap hours — matters as much as technical fit. A region role, for example 'Remote — Europe', usually reflects time-zone coverage or an existing payroll footprint across that region. A country role is the narrowest: the employer can only employ people in the named country or countries, often because of a specific entity, client requirement or benefits setup.",
      "None of these labels says anything about the quality of the job; they only describe who may apply. The best strategy is to search where you are actually eligible, in every hub that includes you, rather than spending applications on roles whose location rules exclude you from the start.",
    ],
  },
];

export const COUNTRY_GUIDE: ContentSection[] = [
  {
    heading: "Remote jobs you can do from {name}: how this list works",
    paragraphs: [
      "Every role on this page mentions {name} in its stated eligibility, and there are currently {count} live roles in the list. That matters because 'remote' on its own tells you nothing about where you may live: employers restrict hiring for payroll, tax, legal and time-zone reasons, and applying to a role that excludes your country usually ends in an automatic rejection. Here, the location line has already been checked against the employer's own listing, so you can spend your time on fit rather than eligibility detective work.",
      "Listings come from employers' own hiring systems — Greenhouse, Lever, Ashby and Breezy — and are re-checked every 2 hours. New roles appear as employers publish them and closed roles are removed, which is why the count on this page moves. Apply through the employer's own link on each listing; Eplicant does not collect applications and never charges job seekers. If a role asks you to pay for equipment, training or an application, it is not legitimate — report it and walk away.",
    ],
  },
  {
    heading: "Before you apply from {name}",
    paragraphs: [
      "Re-read the eligibility wording on the employer's application page, because employers sometimes narrow a location list after publishing. Check the time-zone expectation too: a role open to {name} may still expect overlap with a team elsewhere, and saying clearly in your application where you live, what hours you can overlap and how you communicate asynchronously answers the questions a hiring manager will otherwise have to ask. If salary is stated, note the currency and whether it is a range for the role or adjusted by location; if it is not stated, the category pages and salary insights can help you judge what similar roles publish, without treating any figure as a promise.",
      "Apply early and tailor. Remote roles open to a whole country attract strong competition, and the applications that stand out connect specific experience to the requirements in the listing, show evidence of remote work — writing samples, shipped projects, measurable outcomes — and make eligibility unambiguous. Keep a record of applications and deadlines, and check back: roles are added throughout the day, and the weekly newsletter gathers recent openings if you prefer a digest.",
    ],
    list: [
      "Confirm {name} is still named on the employer's application page.",
      "State your location, time zone and overlap hours in your application.",
      "Tailor your CV to the requirements; lead with relevant, measurable results.",
      "Check salary currency and any location adjustment before you negotiate.",
      "Never pay to apply, and verify the employer if anything looks unusual.",
    ],
  },
  {
    heading: "Frequently asked questions about remote jobs from {name}",
    paragraphs: [
      "Are these jobs based in {name}? No — they are fully remote roles whose employers stated that candidates in {name} may apply. The company and team may be elsewhere, which is exactly why the eligibility label matters. Do I need a work permit for another country? For a role open to {name}, you would normally be employed while living in {name}, either directly or through an employer-of-record arrangement the company uses; the listing or application page should say if anything else is required, and you should confirm before accepting an offer.",
      "What if there are few roles today? Counts move as employers publish and close jobs. Browse the worldwide hub and your category as well, and subscribe to the newsletter — a small list today is not a verdict on next week, and applying early to a fresh listing is worth more than waiting for a perfect one.",
    ],
  },
];

export const CATEGORIES_INDEX_GUIDE: ContentSection[] = [
  {
    heading: "Choosing a category — and reading eligibility inside it",
    paragraphs: [
      "Categories group live roles by field so you can scan the kind of work you actually want instead of scrolling every remote job on the board. Each category page lists current openings in that field, the role titles employers commonly use, the skills they ask for, and practical tips for applying. Counts on the cards are live: they rise and fall as employers publish and close roles, and the board is re-checked against employers' hiring systems every 2 hours.",
      "Inside every category, the eligibility label still decides whether a role is open to you. A worldwide label means the employer stated candidates anywhere can apply; a region or country label limits the role to the named places, usually for payroll, tax or time-zone reasons; and 'eligibility not stated' means the employer only wrote 'remote', so you should confirm on the application page before investing in a tailored application. Searching a category you love but ignoring eligibility is the fastest way to collect rejections that have nothing to do with your ability.",
    ],
  },
  {
    heading: "How to get more from a category page",
    paragraphs: [
      "Start with the newest roles and apply early: remote openings attract applicants from every place they are eligible, and hiring teams often review in batches, so a strong application sent in the first days beats a perfect one sent after interviews have started. Use the common-roles and skills sections to check your CV against the language employers use — if listings keep asking for a tool or responsibility you have genuinely done, name it explicitly rather than hoping a recruiter infers it. Where a category page shows salary benchmarks, they are built only from live listings that publish a pay range, so treat them as a market signal for negotiation, not a promise about any single role.",
      "If your field is quiet today, check neighbouring categories too: operations, support, marketing and product roles overlap more than their titles suggest, and a coordinator role in one category may match your experience better than a specialist title in another. You can also browse by country to see only roles open where you live, or subscribe to the weekly newsletter for a digest of recent openings. And wherever you apply, apply on the employer's own site and never pay for equipment, training or an application — a real employer will not ask.",
    ],
  },
];

export const CATEGORY_GUIDE: ContentSection[] = [
  {
    heading: "Applying for remote {name} jobs: eligibility first",
    paragraphs: [
      "There are currently {count} live remote {name} roles in this list, taken from employers' own hiring systems and re-checked every 2 hours. Before you read a single job description in full, check the eligibility label on each listing. Worldwide means the employer stated candidates anywhere can apply. A region or country label means only people living in the named places are eligible, however strong their {name} experience — payroll, tax and time-zone coverage make those limits real, and applicant tracking systems often screen on location automatically. If a listing says eligibility is not stated, confirm where candidates may live on the application page before writing a tailored application.",
      "Once eligibility fits, compete on evidence. Remote {name} hiring managers cannot watch you work, so they look for proof you can deliver without supervision: measurable outcomes, clear writing, examples of asynchronous collaboration and honest overlap hours with the team's time zone. Mirror the language of the listing where it truthfully matches your experience, lead your CV with the most relevant results, and apply early — popular remote roles receive applications from every eligible country, and shortlists form quickly. Apply on the employer's own site, keep a record of deadlines, and never pay for equipment, training or an application; a legitimate employer will not ask.",
    ],
  },
];

export const COMPANIES_INDEX_GUIDE: ContentSection[] = [
  {
    heading: "How to use this companies list",
    paragraphs: [
      "Every company here has at least one live fully remote role on Eplicant right now, taken from the employer's own hiring system and re-checked every 2 hours. The number beside each name is its current open-role count, and worldwide roles — those the employer stated are open to candidates anywhere — are counted separately where they exist. Open a company to see all of its live roles in one place, each labelled by who can apply: worldwide, a named region, or named countries. That makes this page useful in two directions: if you already admire a company, you can watch its openings directly; if you are exploring, the companies hiring most actively in your field are a good place to start.",
      "A company appearing here does not mean all of its roles are open to you. Eligibility is set per role, not per company: the same employer may hire engineers worldwide, support staff in one region and a finance role in a single country, because payroll entities and time-zone coverage differ by team. Always read the label on the individual listing and confirm it on the application page. Companies also drop off this list when their roles close, and new ones appear as employers publish — so a short list for your field today is a snapshot, not a verdict.",
    ],
  },
  {
    heading: "Applying to a company you found here",
    paragraphs: [
      "Pick the role, not just the logo. Read the full description on the employer's site, check the eligibility and time-zone expectations, and tailor your application to the requirements that are actually listed: relevant outcomes, tools you have used, and evidence you can work well asynchronously. State where you live and your overlap hours clearly, so eligibility is never in doubt. Applying early matters — remote roles draw applicants from every eligible country, and hiring teams often shortlist from the first strong batch rather than waiting for a closing date.",
      "Do a basic legitimacy check before sharing personal documents: the apply link should land on the employer's own site or a recognised applicant tracking system such as Greenhouse, Lever, Ashby or Breezy, and the role should be findable from the company's careers page. A real employer will never ask you to pay for equipment, training, a background check or an application, and will not interview only over a chat app. If a listing looks wrong, report it via the contact page so it can be checked. Finally, keep a simple tracker of where you applied and when; with several companies hiring at once, organised follow-up beats volume.",
    ],
    list: [
      "Check eligibility per role — it varies inside the same company.",
      "Apply on the employer's own site and confirm the role on their careers page.",
      "Tailor to the listed requirements and state your location and time zone.",
      "Apply early; remote shortlists form fast.",
      "Never pay to apply, and report listings that ask for money.",
    ],
  },
];

export const COMPANY_GUIDE: ContentSection[] = [
  {
    heading: "Applying for remote roles at {company}",
    paragraphs: [
      "{company} currently has {count} live fully remote opening(s) listed on Eplicant, taken from the employer's own hiring system and re-checked every 2 hours, so roles that close disappear from this page. Each listing is labelled by who can apply, and eligibility is set per role rather than per company: one {company} role may be open worldwide while another is limited to a region or named countries for payroll, tax or time-zone reasons. Check the label on the specific role you want, and confirm it again on the application page, before spending time on a tailored application.",
      "When you apply, you apply directly with {company} through its own link — Eplicant does not collect applications, does not screen candidates and never charges job seekers. Read the full description on the employer's site, because that page is the source of truth if anything differs from the summary here. Then tailor: connect your experience to the requirements in the listing with measurable outcomes, name the tools you have genuinely used, and show how you work remotely — clear writing, asynchronous updates, and the hours you can overlap with the team. State where you live plainly so eligibility is never in question.",
    ],
  },
  {
    heading: "What to check before you apply to {company}",
    paragraphs: [
      "First, timing. Remote roles at well-known companies attract applicants from every eligible country, and hiring teams often review in batches, so an early, well-matched application usually beats a late, generic one. If a deadline is shown, treat it as real; if none is shown, assume the role can close when enough strong candidates apply. Second, fit: if several {company} roles look plausible, apply to the one whose requirements you match most closely rather than spraying applications across the whole list, which recruiters can see and rarely reward.",
      "Third, legitimacy and safety. The apply link should land on {company}'s own site or a recognised applicant tracking system, and the role should be findable from the company's careers page. A real employer will never ask you to pay for equipment, training, a background check or an application, will not move you to a chat app to 'interview', and will not ask for bank details or identity documents before a written offer. If anything about a listing looks wrong, do not apply — report it via the contact page so it can be checked. If no current {company} role fits, browse other companies hiring remotely or subscribe to the weekly newsletter; new roles are added throughout the day as employers publish them.",
    ],
    list: [
      "Check the eligibility label on the exact role, not just the company.",
      "Apply early and tailor to the listed requirements with measurable results.",
      "State your location, time zone and overlap hours in your application.",
      "Verify the role on the employer's own careers page before sharing documents.",
      "Never pay to apply — report any listing that asks for money.",
    ],
  },
];

export const BLOG_INDEX_GUIDE: ContentSection[] = [
  {
    heading: "What this career advice covers",
    paragraphs: [
      "Eplicant's career advice is written for people applying to fully remote roles, with the problems that actually decide remote applications: eligibility, proof of remote-working skill, and avoiding scams. Articles and guides here cover how to tell whether a remote listing is legitimate, how to write a CV that survives screening for distributed teams, how remote interviews differ from office interviews, how to read salary ranges without treating them as promises, and how to work well across time zones once you are hired. The aim is practical: each piece should leave you with something you can check, change or practise before your next application.",
      "The single most useful habit the advice returns to is checking eligibility before effort. A remote role is only open to you if the employer hires where you live, and many listings limit candidates to named countries or regions for payroll, tax and time-zone reasons. Eplicant labels every listing worldwide, region, country or not stated, using the employer's own words, and the articles explain how to use those labels, what to do when eligibility is not stated, and why applying anyway to a role that excludes your country almost never works.",
    ],
  },
  {
    heading: "How to use these guides with the job board",
    paragraphs: [
      "Read with a live listing open beside you. If you are about to apply, start with the guide to finding legitimate remote jobs and run its five-minute employer check: find the role on the company's own careers page, confirm the apply link lands on a recognised hiring system, and stop if anyone asks for money, moves the interview to a chat app, or wants bank details before a written offer. Then use the CV guide to rewrite your summary and bullets around measurable outcomes and the exact requirements in the listing, and the interview guide to prepare written and recorded answers, because remote hiring is often asynchronous and your writing is part of the assessment.",
      "If you are earlier in the search, use the salary guide and the salary insights tool to understand what live listings actually publish, remembering that benchmarks built from stated ranges describe the market, not what any one employer will offer you. Browse by category to see the role titles and skills employers in your field ask for, and by country to see only roles open where you live. New articles are added over time, and the weekly newsletter collects recent roles and advice together, so subscribing is the easiest way to keep up without checking the board every day. Wherever you apply, apply on the employer's own site — and never pay to apply.",
    ],
    list: [
      "Check eligibility first: worldwide, region, named countries, or not stated.",
      "Verify the employer and the role on the company's own careers page.",
      "Tailor your CV to the listing, with measurable, remote-relevant results.",
      "Prepare for written and asynchronous interview stages, not just calls.",
      "Treat published salary ranges as market signals, not promises.",
      "Never pay for equipment, training or an application.",
    ],
  },
];

export const ARTICLE_GUIDE: ContentSection[] = [
  {
    heading: "Putting this into practice on Eplicant",
    paragraphs: [
      "Whatever stage of the search you are at, the same order of operations saves time: eligibility first, legitimacy second, tailoring third. Check whether a role is open where you live — worldwide, a named region, or named countries — before reading the full description, because a perfect match you are not eligible for is still a rejection. Verify the employer on its own careers page and apply through its own link. Then tailor your application to the requirements in the listing, state your location and time zone clearly, and lead with measurable results and evidence you can work well asynchronously.",
      "Browse live roles by category if you know your field, or by country if you want only roles open where you live, and use the salary insights to sense-check published pay ranges rather than guessing. New roles are checked against employers' hiring systems every 2 hours, and the weekly newsletter gathers recent openings and advice in one email. One rule never changes: a real employer will not ask you to pay for equipment, training or an application. If a listing does, report it and walk away.",
    ],
  },
];

export const ABOUT_SECTIONS: ContentSection[] = [
  {
    heading: "What Eplicant is",
    paragraphs: [
      "We are a job board for fully remote work, built around one question most boards leave you to guess: can I, where I live, actually apply? Every listing on Eplicant is labelled by who can apply, in the employer's own terms — worldwide, a named region, or named countries. That label is the product. Remote work has made location less visible but not less important: employers still face payroll, tax, employment-law and time-zone constraints, and job seekers still waste hours applying to roles that were never open to them. Eplicant exists to remove that guesswork before you invest in an application.",
    ],
  },
  {
    heading: "How listings get here",
    paragraphs: [
      "We collect live roles directly from employers' hiring systems — Greenhouse, Lever, Ashby and Breezy — and re-check those feeds every 2 hours. New roles appear as employers publish them; roles that disappear from the source feed are removed here too, so you don't waste time applying to jobs that have already closed. Employers can also post a remote role directly, free of charge, provided the role is fully remote and states where candidates may live. Hybrid and on-site roles are excluded, and listings that ask applicants for money are removed when reported.",
    ],
  },
  {
    heading: "How eligibility labels work",
    paragraphs: [
      "The label comes only from what the employer stated. We never infer 'worldwide' from the word 'remote'. A worldwide label means the employer stated the role is open anywhere in the world. A region or country label means the employer named where candidates may live, and only candidates there can apply. An 'eligibility not stated' label means the employer didn't say where candidates may live — the role may still be open to you, but confirm on the application page before applying. Honest labels sometimes make the board look smaller than boards that call everything 'work from anywhere'; we think a smaller list you can actually apply to is worth more than a bigger list you can't.",
    ],
  },
  {
    heading: "Who Eplicant helps",
    paragraphs: [
      "Job seekers use Eplicant to shortlist roles they are genuinely eligible for, browse by category or by country, compare companies that are hiring remotely right now, and read practical advice on CVs, interviews, salaries and spotting scams. Employers use it to reach remote candidates without paying to post, and to state eligibility clearly so they receive applications from people they can actually hire. The weekly newsletter gathers recent openings for people who would rather get a digest than check the board daily. In every case the application itself happens on the employer's own site: we connect you to the listing, and then we get out of the way.",
    ],
  },
  {
    heading: "What Eplicant is not",
    paragraphs: [
      "Eplicant is not a recruitment agency — we don't screen, shortlist or place candidates, and we are not the employer for any role listed. We never charge job seekers, for anything, ever, and we don't collect your application: Apply always goes to the employer's own site. If a listing ever asks you for money, it isn't from us and it almost certainly isn't from a real employer. Report it from the listing page and walk away. Spotted a broken listing, a company we should cover, or something we could do better? We read everything sent through the contact page.",
    ],
  },
];

export const SUBMIT_GUIDE: ContentSection[] = [
  {
    heading: "Posting a remote job on Eplicant: how it works",
    paragraphs: [
      "Posting is free, needs no account, and your listing goes live immediately with the eligibility label you state. Candidates apply through your own application link or email address — Eplicant never sits between you and applicants, never collects applications on your behalf, and never charges job seekers. Listings are re-checked regularly, and hybrid or on-site roles are removed: this board is for fully remote roles only, and keeping that promise is what makes the audience worth reaching. If you hire through Greenhouse, Lever, Ashby or Breezy, your roles may already be picked up automatically from your own hiring system, so check the companies list before posting a duplicate.",
      "The most important field on the form is where candidates may live. Choose worldwide only if you can genuinely employ someone anywhere; otherwise name the regions or countries you hire in. That choice becomes the eligibility label on your listing, and it is the first thing candidates check. Roles with clear eligibility receive fewer but far better-matched applications, because people who cannot be hired where they live filter themselves out before applying. Vague wording such as 'remote' with no location, by contrast, attracts applications you will have to reject for payroll or legal reasons that have nothing to do with the candidate's ability.",
    ],
  },
  {
    heading: "Writing a listing that gets qualified applicants",
    paragraphs: [
      "Use the job title candidates actually search for, not an internal level code, and write the description in plain paragraphs: what the role does, what success looks like in the first months, the requirements that are truly required, and the time-zone overlap you expect. State the employment type honestly — full-time, part-time, contract, freelance, internship or volunteer — because remote candidates filter on it. Include a salary range with its currency if you possibly can: listings with published pay consistently attract more and better-matched applicants, and candidates increasingly skip roles that hide pay until the final stage. If pay is adjusted by location, say so in the description so nobody is surprised later.",
      "Be specific about the remote setup. Say whether the role is asynchronous-first or meeting-heavy, what overlap hours are required, whether equipment is provided, and how the interview process works, including any written or recorded stages. Remote candidates judge employers on exactly these details, and clarity here is a competitive advantage for smaller companies that cannot outbid larger ones on salary alone. Finally, never charge applicants anything — not for equipment, training, background checks or 'placement'. Listings that ask candidates for money are removed, and they are the clearest signal of a scam that job seekers are taught to avoid.",
    ],
    list: [
      "State eligibility precisely: worldwide, named regions, or named countries.",
      "Use a searchable job title and describe outcomes, not just duties.",
      "Publish a salary range with currency, and note any location adjustment.",
      "Explain time-zone overlap, async expectations and the interview process.",
      "Keep the role fully remote — hybrid and on-site postings are removed.",
      "Never charge applicants for equipment, training or an application.",
    ],
  },
  {
    heading: "What happens after you post",
    paragraphs: [
      "Your listing is published with its eligibility label and a shareable link you can use anywhere. Applications arrive through your own link or inbox, so your existing hiring process does not change. When the role is filled, remove it or let it expire; listings are re-checked and stale roles are taken down so candidates can trust that what they see is live. If anything about your listing needs correcting — eligibility, salary, deadline — contact the team and it will be updated. Posting costs nothing today; if that ever changes, it will be stated plainly on this page, not buried in fine print.",
    ],
  },
];

export const NEWSLETTER_GUIDE: ContentSection[] = [
  {
    heading: "What is in the weekly digest",
    paragraphs: [
      "One short email a week with recent fully remote roles, gathered from employers' own hiring systems. The digest leads with roles whose eligibility is clear — worldwide openings and roles open to named regions and countries, each labelled the same way as on the board — so you can tell at a glance whether a role is open where you live before you click. It also flags roles closing soon, before their deadlines, and includes one practical tip for remote job hunting, drawn from the career advice guides: checking an employer's legitimacy, tailoring a CV, preparing for asynchronous interviews, or reading a salary range.",
      "The point of the digest is to save checking time, not to replace judgement. Listings on Eplicant are re-checked every 2 hours and removed when they close, but an email is a snapshot: a role in Monday's digest can fill before Friday, and eligibility wording can be updated by the employer. Always confirm the location requirement and deadline on the employer's application page, apply early to roles you genuinely match, and never pay for equipment, training or an application — a real employer will not ask, however convincing the message looks.",
    ],
  },
  {
    heading: "Who the digest is for, and how to use it",
    paragraphs: [
      "It suits anyone who wants remote roles without refreshing a job board every day: people in full-time work watching for the right move, freelancers looking for a staff role, and job seekers in countries where worldwide-eligible roles are the realistic pool. Skim the eligibility labels first and delete ruthlessly — the best use of the digest is a short list of two or three roles you are eligible for and well matched to, each with a tailored application, rather than twenty generic ones. State your location and time zone clearly when you apply, lead with measurable results, and keep a simple record of applications and deadlines.",
      "Between issues, the board itself is always current: browse by category for your field, by country for roles open where you live, or by company if there are employers you particularly want to watch. Salary insights built from live listings that publish pay can help you judge an offer, and the guides cover CVs, interviews and scam-spotting in more depth. Subscribing is free, there is no account to manage, and you can unsubscribe in one click from any issue. Your email address is used to send the digest and is handled as described in the privacy policy; it is never sold. If you are hiring rather than job hunting, posting a fully remote role is free and takes a few minutes — state where candidates may live, publish a salary range if you can, and your listing will reach the same audience this digest serves, with applications going straight to your own link.",
    ],
    list: [
      "Recent fully remote roles, each labelled by who can apply.",
      "Worldwide openings plus region and country roles, clearly marked.",
      "Roles closing soon, flagged before their deadlines.",
      "One practical remote job-hunting tip per issue.",
      "Free, weekly, and unsubscribe in one click.",
      "Eligibility labels on every role, so you can filter by where you live before you click.",
      "Links go to the employer\u2019s own application page, never to a paid application.",
    ],
  },
];

export const TOOLS_GUIDE: ContentSection[] = [
  {
    heading: "How these salary benchmarks are built",
    paragraphs: [
      "Every figure in this calculator comes from pay ranges published on live remote listings on Eplicant — no surveys, no estimates, and no invented numbers. When an employer states an annual US-dollar salary range on a listing, that range is grouped by job family and experience level, and the calculator shows the lower end, median and upper end of the ranges in each group, together with how many listings sit behind the figure. Listings priced in other currencies, or by the hour or month, are excluded so the numbers stay comparable, and a group with too few listings is left blank rather than dressed up as data.",
      "That method has strengths and limits worth understanding before you quote a number. The strength is that these are real ranges employers published for roles that are open now, not what people remember earning or what a survey modelled. The limits are that employers who publish pay are not a random sample of all employers, that a range may be adjusted by candidate location in ways the listing does not spell out, and that titles map imperfectly onto families and levels — one company's 'senior' is another's 'lead'. Treat the median as the centre of what is being advertised, the spread as a sign of how much location, company stage and specialisation matter, and the listing count as your confidence gauge.",
    ],
  },
  {
    heading: "Using benchmarks in a real negotiation",
    paragraphs: [
      "Start by finding your family and level, then look at live listings in that category to see the actual ranges behind the benchmark, including eligibility: a worldwide role and a single-country role at the same title can publish very different pay, because the employer is pricing different labour markets. If an offer sits below the lower end for your level, ask what would move it — scope, level, location band or review timing — rather than simply citing a median. If you are applying, use the range to set expectations in application forms honestly: a figure inside the published spread for roles you are eligible for is defensible, and one far above it needs evidence of scarce, measurable impact.",
      "Employers can use the same numbers in reverse. If your published range sits well below comparable live listings, strong remote candidates will see that before they apply, and eligibility clarity plus a credible range will do more for application quality than any perk list. Whatever side you are on, remember what the calculator cannot tell you: total compensation, equity, benefits, job security and how the work actually feels. Use it to ground the conversation in what the live market is publishing today, then judge the specific role — its eligibility, team, time-zone expectations and growth — on its own merits. Figures update as listings arrive and close, so check back rather than relying on a screenshot.",
    ],
    list: [
      "Figures come only from live listings that publish an annual USD range.",
      "Blank cells mean too few listings — the data is not invented to fill gaps.",
      "Check eligibility and location bands before comparing two ranges.",
      "Use the median as a market centre, not a promise for any single role.",
      "Weigh total compensation and the role itself, not salary alone.",
    ],
  },
];

export const JOB_GUIDE: ContentSection[] = [
  {
    heading: "Before you apply for this {title} role",
    paragraphs: [
      "Check eligibility first. This listing is labelled {location}, taken from {company}'s own words: if it names a region or countries, only candidates living there can be hired, usually for payroll, tax or time-zone reasons, and applying from outside that area almost always ends in an automatic rejection. If eligibility is not stated, confirm where candidates may live on the application page before writing a tailored application. Then re-read the requirements above and apply early — remote roles attract applicants from every eligible place, and hiring teams often shortlist from the first strong batch.",
      "Apply directly with {company} through the apply link; Eplicant does not collect applications and never charges job seekers. Tailor your CV to the requirements in this description, lead with measurable results, state where you live and the hours you can overlap with the team, and show evidence you work well asynchronously — clear writing is part of the assessment for remote roles. Verify the role on the employer's own careers page before sharing personal documents, and walk away from anything that asks you to pay for equipment, training or an application, moves the interview to a chat app, or requests bank details before a written offer. If this role is not the right fit, the similar roles below and the category and country hubs are checked against employers' hiring systems every 2 hours, so fresh options arrive throughout the day.",
    ],
  },
];

export const ADVERTISE_SECTIONS: ContentSection[] = [
  {
    heading: "Reach candidates who check eligibility first",
    paragraphs: [
      "Eplicant is a remote-only job board built around one question most boards leave candidates to guess: can I, where I live, actually apply? Every listing is labelled by who can apply, in the employer's own terms — worldwide, a named region, or named countries. That label is the first thing our visitors check, before title, salary or company. For an employer, that means the people who click through to your application page have already filtered themselves on the constraint that rejects more remote applications than any other: location eligibility. Fewer applications that were never hireable, more from people you can actually employ.",
      "We will not quote you traffic or subscriber numbers we cannot stand behind. Eplicant is a young, growing board: listings are collected from employers' own hiring systems — Greenhouse, Lever, Ashby and Breezy — re-checked every 2 hours, and removed when they close, alongside roles employers post directly. Posting is free today, so the honest pitch is simple: it costs nothing to put a fully remote role in front of job seekers who are specifically looking for roles they are eligible for, and applications go straight to your own link or inbox. If paid promotion is ever introduced, it will be labelled as such and priced plainly on this page.",
    ],
  },
  {
    heading: "How advertising on Eplicant works",
    paragraphs: [
      "There are two routes in. If your company hires through Greenhouse, Lever, Ashby or Breezy, your fully remote roles may already be picked up automatically from your own hiring system — check the companies list before posting a duplicate. If not, posting directly is free, needs no account, and goes live immediately with the eligibility label you state. Candidates apply through your application link; Eplicant never sits between you and applicants, never collects applications on your behalf, and never charges job seekers anything, ever.",
      "The most important decision you make is the eligibility wording. Choose worldwide only if you can genuinely employ someone anywhere in the world, directly or through an employer-of-record. Otherwise name the regions or countries you hire in, exactly as you would on your own careers page. Clear eligibility is a competitive advantage here: candidates trust listings whose label matches the application page, and they skip vague ones. A role labelled honestly for one country will outperform a role that claims worldwide and then rejects people at the location question, because our audience is trained by the board itself to check.",
    ],
    list: [
      "Fully remote roles only — hybrid and on-site postings are removed.",
      "State eligibility precisely: worldwide, named regions, or named countries.",
      "Publish a salary range with currency if you can; listings with pay attract better-matched applicants.",
      "Applications go to your own link — no middleman, no candidate fees.",
      "Posting is free today; any future paid options will be labelled and priced here.",
    ],
  },
  {
    heading: "What makes a listing perform here",
    paragraphs: [
      "Use the job title candidates actually search for, not an internal level code, and write the description in plain paragraphs: what the role does, what success looks like in the first months, the requirements that are truly required, and the time-zone overlap you expect. State the employment type honestly — full-time, part-time, contract, freelance, internship or volunteer — because remote candidates filter on it. If pay is adjusted by location, say so in the description so nobody is surprised at offer stage; candidates comparing a worldwide role with a single-country role at the same title are comparing different labour markets, and they know it.",
      "Be specific about the remote setup, because that is what remote candidates judge employers on: asynchronous-first or meeting-heavy, required overlap hours, equipment provided or not, and how the interview process works, including any written or recorded stages. Smaller companies that cannot outbid larger ones on salary routinely win here on clarity. Finally, the hard rule: never charge applicants anything — not for equipment, training, background checks or placement. Listings that ask candidates for money are removed, and they are the clearest scam signal job seekers are taught to walk away from.",
    ],
  },
  {
    heading: "Partnerships and featured placements",
    paragraphs: [
      "If you run a remote-work newsletter, community, course or tool and want to reach the same audience, or if you are an employer interested in featured placement when it launches, contact the team and say what you have in mind. We are interested in arrangements that help job seekers find roles they are genuinely eligible for: newsletter swaps with other remote-work publications, resource-page listings that describe the eligibility labelling accurately, and employer features that keep the same honesty rules as ordinary listings. We do not sell links, we do not publish paid content disguised as advice, and we do not share candidate data — there is no candidate database to share, because applications happen on your site, not ours.",
      "When your role is filled, remove the listing or let it expire; stale roles are taken down so candidates can trust that what they see is live. If anything about your listing needs correcting — eligibility, salary, deadline — contact the team and it will be updated. Start by posting the role free, check how the eligibility label reads next to comparable roles in your category and country hubs, and then talk to us about doing more.",
    ],
  },
];
