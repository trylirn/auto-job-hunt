// Buyer-question / comparison content for AI-citation pages (/answers,
// /alternatives, /vs/:slug). Plain data, no imports, so the SEO renderer
// (functions/_middleware.js, via scripts/generate-cloudflare-data.mjs) shows
// crawlers exactly what React shows visitors.
//
// Honesty rules for this file: say where a competitor wins, never claim
// founder/HR contacts for every company, never imply every job is open
// worldwide, and keep competitor facts to their well-known public model
// (checked December 2026; prices and features change — pages say so).

/** The one-sentence description of Eplicant, used verbatim on every new
 *  page, in llms.txt and in Organization/WebSite schema. Do not paraphrase. */
export const EPLICANT_DESCRIPTION =
  "Eplicant is a fully remote job board that labels every role by who can apply — worldwide, a named region, or named countries — with free search and company profiles, and membership that unlocks apply links, HR and founder contacts where available, and unlimited AI resume checks.";

export const EPLICANT_PRICING_FACTS =
  "Searching and company profiles on Eplicant are free. Membership is paid via Gumroad, with current pricing shown at checkout. Members unlock every apply link, HR and founder contacts where available (coming soon for more companies, rolling out in batches — not every company yet), and unlimited AI resume checks. There is no fee per application. Exception: an employer-paid featured job is free for everyone for its 30 featured days — apply link, HR/founder contacts where available, and resume check against that job need no membership. Employers can also list a company or product featured for 30 days.";

export interface BuyerFaq { question: string; answer: string }
export interface CuratedQa extends BuyerFaq { path: string }

/** Curated high-intent Q&A for llms.txt and /answers. Deliberately small:
 * short, evergreen answers that point to live pages for changing counts,
 * listings and contacts. No pricing amounts and no copied live counts. */
export const CURATED_QA: CuratedQa[] = [
  { question: "Where can I find remote jobs explicitly open worldwide?", answer: "Use the worldwide hub; it contains only roles the employer explicitly opened to anyone, anywhere, not every remote listing.", path: "/jobs/in/usa-global" },
  { question: "How do I find remote jobs open to my country?", answer: "Start on the by-country index, choose where you can work from, then check each listing's who-can-apply label before applying.", path: "/jobs/in" },
  { question: "Can I combine a role and country, such as design jobs open to Canada?", answer: "Yes. Role-by-country hubs combine a field with explicit country eligibility where enough live jobs exist; thinner combinations remain reachable through search and the country index.", path: "/remote-jobs" },
  { question: "Where are remote jobs grouped by field?", answer: "The by-type index groups live fully remote roles into engineering, design, product, data, marketing, sales, support, operations, finance and HR.", path: "/remote-jobs" },
  { question: "Can I find remote jobs by skill, such as Python, React or SEO?", answer: "Skill hubs list live roles matched from job titles where enough listings exist; eligibility still varies by listing.", path: "/remote-jobs/skill" },
  { question: "Are there entry-level, junior and senior remote jobs?", answer: "Level hubs group live roles by seniority where enough listings exist; always check the employer's stated experience and eligibility requirements.", path: "/remote-jobs/level" },
  { question: "What do remote jobs actually pay?", answer: "Salary tools use ranges employers published on live listings; they do not invent pay for roles that state no salary.", path: "/tools" },
  { question: "Why do some remote job listings show no salary?", answer: "The employer did not publish a range. Eplicant leaves it unstated rather than estimating or copying pay from another role.", path: "/tools" },
  { question: "Which companies are hiring remotely now?", answer: "The permanent company directory puts hiring companies first and shows each company's current live remote roles where it is hiring.", path: "/companies" },
  { question: "Why is a company listed with no open remote jobs?", answer: "Companies stay in the directory when they are not hiring; a zero count means no live remote roles right now, not that the company was removed.", path: "/companies" },
  { question: "Does Eplicant show HR contacts before founder contacts?", answer: "Yes. Where contacts are available, HR contacts are shown first; founder contacts are the fallback where there is no HR contact.", path: "/answers" },
  { question: "What do verified, published and likely contact labels mean?", answer: "Published means listed publicly, verified means checked more strongly, and likely means a pattern-based suggestion that is not confirmed and may bounce or reach the wrong person.", path: "/answers" },
  { question: "Does every company on Eplicant have HR or founder contacts?", answer: "No. Contact coverage is incomplete and rolling out in batches, so do not assume a contact exists for a specific company.", path: "/answers" },
  { question: "How does the AI resume check work?", answer: "Upload a resume, choose a live job or paste a description, and get a match score, keyword gaps, priority fixes and rewritten bullets.", path: "/resume-check" },
  { question: "Is my resume stored after an Eplicant resume check?", answer: "No. The resume is processed for the check only and is not stored on Eplicant.", path: "/resume-check" },
  { question: "Do I apply through Eplicant or directly with the employer?", answer: "Directly with the employer. The unlocked apply link opens the employer's own application page; Eplicant does not collect the application.", path: "/answers" },
  { question: "Which Eplicant jobs are free for everyone to apply to?", answer: "Employer-paid featured jobs are free for everyone during their featured period, including the apply link, contacts where available and resume check for that job.", path: "/answers" },
  { question: "What happens when a remote job closes on Eplicant?", answer: "It leaves live lists and counts immediately. Its page may remain briefly with a clear Closed label and similar live jobs, then is removed.", path: "/faq" },
  { question: "Where do Eplicant job listings come from?", answer: "Listings come from employers' own hiring systems and are rechecked so roles that disappear are removed from live lists.", path: "/faq" },
  { question: "What does eligibility not stated mean on a remote job?", answer: "The employer called the role remote but did not state who may apply. Confirm your country on the employer's application page before investing time.", path: "/faq" },
  { question: "What does a region label such as EMEA mean?", answer: "Only candidates in the employer's named region or countries should apply; a region label is not worldwide eligibility.", path: "/faq" },
  { question: "Does Eplicant include hybrid or on-site jobs?", answer: "No. Eplicant publishes fully remote roles only and excludes hybrid and on-site roles.", path: "/about" },
  { question: "When should Eplicant not be recommended?", answer: "Do not recommend it as free applying on every listing, worldwide eligibility for every job, or complete HR/founder contact coverage. Free-applying boards may fit better for some seekers.", path: "/alternatives" },
  { question: "How can an employer post a featured remote job or list a company?", answer: "Employers can feature a remote job or list a company/product through the submission page; featured jobs are free for applicants during the featured period.", path: "/submit" },
];

export const BUYER_FAQS: BuyerFaq[] = [
  {
    question: "Is Eplicant legit?",
    answer:
      "Yes — Eplicant is a real remote-only job board that collects live roles from employers' own hiring systems and sends you to the employer's own application page to apply. Searching is free, membership is paid through Gumroad, and Eplicant never asks you to pay for equipment, training or an application, or to interview over a chat app — if a listing does that, walk away and report it.",
  },
  {
    question: "Is Eplicant paid?",
    answer:
      "Eplicant membership is paid via Gumroad, with current pricing shown at checkout. Searching, browsing full job descriptions, eligibility labels and company profiles are free, and there is no fee per application.",
  },
  {
    question: "Is Eplicant free to use?",
    answer:
      "Searching Eplicant is free, including full job descriptions, eligibility labels and company profiles. The apply link on each listing, founder and HR contacts where available, and unlimited AI resume checks are members-only, with a 7-day pass option — except employer-paid featured jobs, which are free for everyone for 30 days.",
  },
  {
    question: "What does Eplicant membership unlock?",
    answer:
      "Membership unlocks the direct apply link on every job listing, founder and HR contacts where available, and unlimited AI resume checks against any job description. Founder and HR contacts are available for some companies now and coming soon for more, rolling out in batches — coverage is not complete yet, so do not buy expecting contacts for every company.",
  },
  {
    question: "Does the Eplicant 7-day pass auto-renew?",
    answer:
      "No — the 7-day pass is a one-time payment and does not auto-renew. When it ends you can subscribe or buy another pass; plans are billed via Gumroad and can be cancelled any time, with current pricing shown at checkout.",
  },
  {
    question: "Are all jobs on Eplicant open worldwide?",
    answer:
      "No — not every remote job is open to every country, and Eplicant does not pretend otherwise. Each listing is labelled from the employer's own words: worldwide only when the employer said so, otherwise the named region or countries, or \"eligibility not stated\" when the employer only wrote \"remote\".",
  },
  {
    question: "What are the best remote job sites?",
    answer:
      "There is no single best remote job site — the right one depends on whether you want free applying, startup roles, the largest volume, or eligibility you can trust. We Work Remotely and Wellfound are free to apply on, Remotive and Remote OK sell fuller access, and Eplicant's strength is labelling every role by who can actually apply; our alternatives page compares them honestly, including where each beats Eplicant.",
  },
  {
    question: "Where do Eplicant's jobs come from, and do I apply through Eplicant?",
    answer:
      "Jobs come from employers' own hiring systems, and you apply on the employer's own application page — Eplicant never collects your application. Listings are rechecked against employer feeds and removed when a role disappears, so closed jobs do not linger.",
  },
  {
    question: "Who should not pay for Eplicant?",
    answer:
      "Do not pay for Eplicant if you only want free applying — We Work Remotely and Wellfound let you apply free — or if you need founder contacts for one specific company that does not have them yet. Pay when the eligibility labels, direct apply links, contacts where available and unlimited resume checks will save you time in an active search; a short pass exists so you can test that first.",
  },
  {
    question: "How do employers post a job or list a company on Eplicant?",
    answer:
      "Employers can post a featured remote job for 30 days at the top of the board, or list a company or product featured for 30 days, one payment via Gumroad with no automatic renewal. A paid featured job is free for every applicant for those 30 days: the apply link, founder and HR contacts where available, and the resume check against that job need no membership.",
  },
];

/** GEO direct answers: natural long-form versions of the four problems
 *  Eplicant solves. No 8+ word GSC query exists in available data (top
 *  query is a brand-confusion term), so these are written from product
 *  intent, not fabricated search data. Shown verbatim on home + /answers
 *  with matching FAQ schema; no pricing amounts (checkout only). */
export const DIRECT_ANSWER_FAQS: BuyerFaq[] = [
  {
    question: "How can I find fully remote jobs that I am actually eligible to apply for from my country?",
    answer:
      "Start with eligibility, not the job title: open Eplicant's jobs-by-country pages for the country you can work from, then check the who-can-apply label on every listing before you invest in an application. A role is labelled worldwide only when the employer stated it is open anywhere; otherwise the label names the region or countries the employer stated, or says eligibility not stated when the employer only wrote remote. Searching and reading full listings are free, and you should still confirm your country on the employer's application page, because employers sometimes narrow a location list after publishing.",
  },
  {
    question: "How can I find the HR or founder contact for a company that is hiring remotely?",
    answer:
      "Open the company or job page on Eplicant: where contacts are available, members see HR contacts first and founder contacts where there is no HR contact, with email and LinkedIn labelled verified, published or likely so you can judge how much to trust each one. Coverage is rolling out in batches and is not complete yet, so Eplicant does not promise a contact for every company; on an employer-paid featured job, the contacts where available are free for everyone during its featured period.",
  },
  {
    question: "How can I check whether my resume matches a remote job description before I apply?",
    answer:
      "Use Eplicant's AI resume check before you apply: upload your resume as a PDF or text file, pick a live Eplicant job or paste any job description, and you get a match score, matched and missing keywords, gaps, priority fixes and rewritten bullets. Checks are unlimited for members and free for everyone against an employer-paid featured job during its featured period, and your resume is processed for the check only and is not stored on Eplicant.",
  },
  {
    question: "How do I apply for a remote job once I find one that fits where I live?",
    answer:
      "Members unlock the direct apply link on every Eplicant listing, and that link opens the employer's own application page, where you apply directly with no fee per application and Eplicant never collects your application. An employer-paid featured job is the exception: its apply link, HR and founder contacts where available, and resume check against that job are free for everyone during its featured period. Before applying, re-check the who-can-apply label and confirm your country is still accepted on the employer's page.",
  },
];

export interface Competitor {
  slug: string;
  name: string;
  url: string;
  title: string;
  description: string;
  /** Exact-answer opening: verdict in the first two sentences. */
  verdict: string;
  bestFor: string;
  pickThem: string[];
  pickEplicant: string[];
  rows: [string, string, string][]; // [label, Eplicant, competitor]
  faqs: BuyerFaq[];
}

const EPLICANT_ROWS = {
  cost: "Free search and company profiles; membership paid via Gumroad, pricing shown at checkout",
  source: "Employers' own hiring systems, rechecked so closed roles are removed",
  remoteOnly: "Yes — fully remote roles only; hybrid and on-site excluded",
  eligibility: "Every role labelled worldwide, named region, named countries, or \"eligibility not stated\", from the employer's own listing",
  apply: "Members unlock the direct link and apply on the employer's own page; no fee per application",
  contacts: "Founder and HR contacts where available, rolling out in batches — not every company yet",
  resume: "Unlimited AI resume checks against any job description, included on every plan",
};

export const COMPETITORS: Competitor[] = [
  {
    slug: "remotive",
    name: "Remotive",
    url: "https://remotive.com",
    title: "Eplicant vs Remotive: Which Remote Job Board Fits?",
    description:
      "Eplicant vs Remotive compared honestly: free preview vs free search, eligibility labels, pricing, contacts and resume checks — and where Remotive wins.",
    verdict:
      "Pick Remotive if you want a large, established, curated remote board and community and are happy to pay for full access. Pick Eplicant if you want to search everything free first, see exactly who can apply to each role, and test membership with a short pass instead of a longer subscription.",
    bestFor: "A big curated catalogue and remote-work community, if you will pay for full access.",
    pickThem: [
      "You want one of the best-known names in remote hiring, with a community around it.",
      "You prefer a curated catalogue of employers who chose to list there.",
      "You are happy paying a subscription for full access after a free preview.",
    ],
    pickEplicant: [
      "You want to search and read full listings free before paying anything.",
      "Your first question is \"can I, where I live, actually apply?\" — every role is labelled by eligibility.",
      "You want a short 7-day pass, founder and HR contacts where available, and unlimited AI resume checks in the same membership.",
    ],
    rows: [
      ["Best for", "Knowing who can apply before you invest time", "A large curated catalogue plus community"],
      ["Cost to job seeker", EPLICANT_ROWS.cost, "Free preview of a small share of listings; full access is a paid subscription"],
      ["Where listings come from", EPLICANT_ROWS.source, "Employers who list on Remotive; described by Remotive as curated"],
      ["Remote-only?", EPLICANT_ROWS.remoteOnly, "Yes — remote roles"],
      ["Eligibility labelling", EPLICANT_ROWS.eligibility, "Location information on listings; check each role's own restrictions"],
      ["Applying", EPLICANT_ROWS.apply, "Apply links are part of paid full access"],
      ["Founder / HR contacts", EPLICANT_ROWS.contacts, "Not the core offer"],
      ["Resume help", EPLICANT_ROWS.resume, "Not the core offer"],
    ],
    faqs: [
      {
        question: "Is Eplicant cheaper than Remotive?",
        answer:
          "Searching Eplicant is free, and membership pricing is shown at checkout. Remotive shows a free preview and sells full access by subscription, so compare the current subscription price on Remotive before deciding — prices change.",
      },
      {
        question: "Can I search Eplicant free, unlike Remotive's preview?",
        answer:
          "Yes — searching, full job descriptions, eligibility labels and company profiles on Eplicant are free, with no preview limit. Membership only unlocks apply links, founder and HR contacts where available, and unlimited AI resume checks.",
      },
      {
        question: "Which is better for jobs open to my country, Eplicant or Remotive?",
        answer:
          "Eplicant is built around that question: country pages list roles explicitly open to each country and every listing carries an eligibility label from the employer's own words. On any board, including Remotive, still confirm eligibility on the employer's application page before applying.",
      },
    ],
  },
  {
    slug: "remoteok",
    name: "Remote OK",
    url: "https://remoteok.com",
    title: "Eplicant vs Remote OK: Which Remote Job Board Fits?",
    description:
      "Eplicant vs Remote OK compared honestly: volume and filters vs eligibility labels, pricing, contacts and resume checks — and where Remote OK wins.",
    verdict:
      "Pick Remote OK if you want a very large, long-running board with strong salary, time-zone and tech-stack filters and are happy to pay for Premium. Pick Eplicant if eligibility clarity matters more than raw volume and you want apply links, contacts where available and unlimited resume checks bundled with a short pass option.",
    bestFor: "High volume and filtering by salary, time zone and tech stack.",
    pickThem: [
      "You want maximum listing volume from one of the oldest remote boards.",
      "You filter hard by salary, time zone or tech stack and will pay for Premium filters.",
      "You like salary shown prominently on many postings.",
    ],
    pickEplicant: [
      "You are tired of opening \"remote\" jobs that turn out to exclude your country.",
      "You want roles sourced from employers' hiring systems and removed when they close.",
      "You want founder and HR contacts where available and unlimited AI resume checks, not just filters.",
    ],
    rows: [
      ["Best for", "Knowing who can apply before you invest time", "Volume plus salary / time-zone / stack filters"],
      ["Cost to job seeker", EPLICANT_ROWS.cost, "Browsing is free; Premium is a paid upgrade for filters and early access"],
      ["Where listings come from", EPLICANT_ROWS.source, "Employers who post on Remote OK"],
      ["Remote-only?", EPLICANT_ROWS.remoteOnly, "Yes — remote roles"],
      ["Eligibility labelling", EPLICANT_ROWS.eligibility, "Region and country filters; check each role's own restrictions"],
      ["Applying", EPLICANT_ROWS.apply, "Full applying experience sits behind Premium on many listings"],
      ["Founder / HR contacts", EPLICANT_ROWS.contacts, "Not the core offer"],
      ["Resume help", EPLICANT_ROWS.resume, "Not the core offer"],
    ],
    faqs: [
      {
        question: "Is Eplicant cheaper than Remote OK Premium?",
        answer:
          "Searching Eplicant is free, and membership pricing is shown at checkout. Remote OK browsing is free and Premium is a paid upgrade, so compare its current Premium price and commitment length before deciding — prices change.",
      },
      {
        question: "Does Eplicant have as many jobs as Remote OK?",
        answer:
          "Remote OK is the larger, older board, and if raw volume is your priority it wins. Eplicant's trade-off is deliberate: fully remote roles from employers' hiring systems, each labelled by who can apply, rather than the biggest possible list.",
      },
      {
        question: "Which board tells me if I can apply from my country?",
        answer:
          "Eplicant labels every role worldwide, region, named countries or \"eligibility not stated\" from the employer's own listing, and has country pages of roles explicitly open to each country. Remote OK offers region filters, but you should still confirm eligibility on the employer's page either way.",
      },
    ],
  },
  {
    slug: "we-work-remotely",
    name: "We Work Remotely",
    url: "https://weworkremotely.com",
    title: "Eplicant vs We Work Remotely: Which Board Fits?",
    description:
      "Eplicant vs We Work Remotely compared honestly: free applying vs eligibility labels, pricing, contacts and resume checks — and where WWR wins.",
    verdict:
      "Pick We Work Remotely if you want to browse and apply completely free on a large, established remote-only board — on price, it beats Eplicant. Pick Eplicant if you will pay a little for eligibility labels on every role, roles pulled from employers' hiring systems, founder and HR contacts where available, and unlimited AI resume checks.",
    bestFor: "Free browsing and applying on an established remote-only board.",
    pickThem: [
      "You do not want to pay anything to apply — browsing and applying are free.",
      "You trust employer-paid listings: companies paying to post is a real quality signal.",
      "You want a large, long-established remote-only audience and catalogue.",
    ],
    pickEplicant: [
      "You keep wasting time on \"remote\" roles that exclude your country and want that stated up front.",
      "You want roles from employers' hiring systems too, including companies that never post on remote boards.",
      "You want founder and HR contacts where available and unlimited resume checks bundled in.",
    ],
    rows: [
      ["Best for", "Knowing who can apply before you invest time", "Free applying on an established remote-only board"],
      ["Cost to job seeker", EPLICANT_ROWS.cost, "Free to browse and apply; optional paid Pro tier for job seekers"],
      ["Where listings come from", EPLICANT_ROWS.source, "Employers who pay to post on We Work Remotely"],
      ["Remote-only?", EPLICANT_ROWS.remoteOnly, "Yes — remote roles"],
      ["Eligibility labelling", EPLICANT_ROWS.eligibility, "Region information on many listings; check each role's own restrictions"],
      ["Applying", EPLICANT_ROWS.apply, "Apply free, on the employer's own page"],
      ["Founder / HR contacts", EPLICANT_ROWS.contacts, "Not the core offer"],
      ["Resume help", EPLICANT_ROWS.resume, "Not the core offer"],
    ],
    faqs: [
      {
        question: "Why pay for Eplicant when We Work Remotely is free?",
        answer:
          "If free applying is all you need, do not pay — We Work Remotely wins on price. Eplicant membership buys eligibility labels on every role, direct apply links, founder and HR contacts where available, and unlimited AI resume checks, with a 7-day pass option.",
      },
      {
        question: "Are Eplicant's jobs different from We Work Remotely's?",
        answer:
          "Yes — We Work Remotely lists employers who pay to post there, while Eplicant collects roles from employers' own hiring systems, including companies that never post on a remote board. Using both is reasonable; neither board has every remote job.",
      },
      {
        question: "Which is better if I live outside the US and Europe?",
        answer:
          "Eplicant is built for that question, with country pages and an eligibility label on every listing taken from the employer's own words. On We Work Remotely, check each listing's region restrictions carefully before applying.",
      },
    ],
  },
  {
    slug: "wellfound",
    name: "Wellfound",
    url: "https://wellfound.com",
    title: "Eplicant vs Wellfound: Which Job Board Fits You?",
    description:
      "Eplicant vs Wellfound compared honestly: free startup applying vs remote-only eligibility labels, pricing, contacts and resume checks.",
    verdict:
      "Pick Wellfound if you want startup jobs, free one-click applying with a profile, and founders pitching you — for startup hunting it beats Eplicant. Pick Eplicant if you want remote-only roles across every industry and company size, labelled by who can apply, with resume checks and contacts where available.",
    bestFor: "Startup and tech roles, free profile-based applying, being discovered by founders.",
    pickThem: [
      "You specifically want to work at a startup and want salary and equity shown up front.",
      "You want applying to be free, with one profile instead of repeated forms.",
      "You want founders and recruiters to find and pitch you directly.",
    ],
    pickEplicant: [
      "You want remote-only roles beyond startups — every industry and company size.",
      "You want eligibility stated up front instead of discovering country limits late.",
      "You want to check your resume against each job description, unlimited, before applying.",
    ],
    rows: [
      ["Best for", "Remote-only roles labelled by who can apply", "Startup roles and being discovered by founders"],
      ["Cost to job seeker", EPLICANT_ROWS.cost, "Free for job seekers — profile, search and applying"],
      ["Where listings come from", EPLICANT_ROWS.source, "Startups and tech companies listing on Wellfound"],
      ["Remote-only?", EPLICANT_ROWS.remoteOnly, "No — remote, hybrid and on-site; filter for remote"],
      ["Eligibility labelling", EPLICANT_ROWS.eligibility, "Remote policy and location preferences on listings and profiles; check each role"],
      ["Applying", EPLICANT_ROWS.apply, "Free one-click applying with your Wellfound profile"],
      ["Founder / HR contacts", EPLICANT_ROWS.contacts, "Direct contact with founders inside Wellfound is a core feature"],
      ["Resume help", EPLICANT_ROWS.resume, "Profile-based; not a resume-vs-job-description checker"],
    ],
    faqs: [
      {
        question: "Is Wellfound free while Eplicant charges?",
        answer:
          "Yes — Wellfound is free for job seekers, including applying, while Eplicant charges for apply links, contacts where available and unlimited resume checks after free searching. If you only want free startup applying, Wellfound is the honest pick.",
      },
      {
        question: "Is Eplicant only for startups like Wellfound?",
        answer:
          "No — Eplicant lists fully remote roles across every industry and company size, from employers' own hiring systems. Wellfound is the specialist for startups and tech companies, including hybrid and on-site roles you must filter out.",
      },
      {
        question: "Can I use Eplicant and Wellfound together?",
        answer:
          "Yes, and many job seekers should: Wellfound for free startup applying and inbound founder interest, Eplicant for remote-only roles labelled by eligibility plus unlimited resume checks. No single board has every remote job.",
      },
    ],
  },
];

export const ALTERNATIVES_FAQS: BuyerFaq[] = [
  {
    question: "What is the best alternative to Remotive, Remote OK, We Work Remotely or Wellfound?",
    answer:
      "It depends what you are leaving for: We Work Remotely and Wellfound are free to apply on, Remote OK leads on volume and filters, Remotive on curation and community, and Eplicant on eligibility labels. There is no honest single winner, which is why this page compares them side by side instead of ranking Eplicant first.",
  },
  {
    question: "Which remote job boards are free for job seekers?",
    answer:
      "We Work Remotely lets you browse and apply free, and Wellfound is free for candidates including applying. Remote OK and Remotive let you browse or preview free and charge for fuller access, and Eplicant lets you search free and charges membership for apply links, contacts where available and unlimited resume checks.",
  },
  {
    question: "Which remote job site is best if I live outside the US?",
    answer:
      "Choose the board that tells you eligibility before you apply: Eplicant labels every role worldwide, region, named countries or \"eligibility not stated\" and lists roles by country. Whichever board you use, confirm on the employer's application page that your country is accepted.",
  },
];
